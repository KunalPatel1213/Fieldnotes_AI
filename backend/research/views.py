import json
import logging
import threading
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_http_methods
from .models import ResearchJob

logger = logging.getLogger(__name__)

def serialize(job):
    return {
        "id": job.id, "topic": job.topic, "status": job.status, "step": job.step,
        "message": job.message, "search_results": job.search_results,
        "scraped_content": job.scraped_content, "report": job.report,
        "feedback": job.feedback, "error": job.error,
        "created_at": job.created_at.isoformat(), "updated_at": job.updated_at.isoformat(),
    }

def _run_job(job_id):
    job = ResearchJob.objects.filter(id=job_id).first()
    if job is None:
        return
    job.status, job.step, job.message = ResearchJob.Status.RUNNING, "search", "Starting research"
    job.save(update_fields=["status", "step", "message", "updated_at"])
    try:
        from pipeline import run_research_pipeline

        def update(step, message):
            ResearchJob.objects.filter(id=job_id).update(step=step, message=message)
        result = run_research_pipeline(job.topic, progress_callback=update)
        ResearchJob.objects.filter(id=job_id).update(
            status=ResearchJob.Status.COMPLETED, step="completed", message="Research is ready",
            search_results=result.get("search_results", ""), scraped_content=result.get("scraped_content", ""),
            report=result.get("report", ""), feedback=result.get("feedback", ""),
        )
    except Exception as exc:
        logger.exception("Research job %s failed", job_id)
        detail = str(exc)
        if "tokens per minute" in detail.lower():
            detail = "The Groq token limit was reached. Try again shortly or use an account with a higher token limit."
        elif "connection error" in detail.lower():
            detail = "Could not connect to Groq or Tavily. Check network access and API credentials."
        else:
            detail = "The research provider could not complete this request. Check backend logs for details."
        ResearchJob.objects.filter(id=job_id).update(
            status=ResearchJob.Status.FAILED, step="failed", message="Research could not be completed", error=detail
        )

@require_GET
def health(request):
    return JsonResponse({"status": "ok", "service": "research-api"})

@csrf_exempt
@require_http_methods(["GET", "POST"])
def research_list(request):
    if request.method == "GET":
        return JsonResponse({"results": [serialize(job) for job in ResearchJob.objects.all()[:50]]})
    try:
        body = json.loads(request.body or b"{}")
    except json.JSONDecodeError:
        return JsonResponse({"error": "Request body must be valid JSON."}, status=400)
    if not isinstance(body, dict):
        return JsonResponse({"error": "Request body must be a JSON object."}, status=400)
    topic = str(body.get("topic", "")).strip()
    if not topic:
        return JsonResponse({"error": "Add a topic to research."}, status=400)
    if len(topic) > 300:
        return JsonResponse({"error": "Topic must be 300 characters or fewer."}, status=400)
    job = ResearchJob.objects.create(topic=topic)
    threading.Thread(target=_run_job, args=(job.id,), daemon=True).start()
    return JsonResponse(serialize(job), status=202)

@require_GET
def research_detail(request, job_id):
    try:
        job = ResearchJob.objects.get(id=job_id)
    except ResearchJob.DoesNotExist:
        return JsonResponse({"error": "Research job not found."}, status=404)
    return JsonResponse(serialize(job))

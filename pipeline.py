import sys

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8")

from agents import build_reader_agent, build_search_agent, run_writer, run_critic

def run_research_pipeline(topic: str, progress_callback=None) -> dict:
    topic = topic.strip()
    if not topic:
        raise ValueError("A research topic is required.")

    def progress(step, message):
        if progress_callback:
            progress_callback(step, message)

    state = {}

    # search agent working
    print("\n" + " = " * 50)
    print("step 1 - search agent is working ...")
    progress("search", "Searching reliable sources")

    search_agent = build_search_agent()
    search_result = search_agent.invoke({
        "messages": [("user", f"Find recent, reliable and detailed information about : {topic}")]
    })

    state["search_results"] = search_result['messages'][-1].content
    if not state["search_results"].strip():
        raise RuntimeError("The search agent returned no results.")
    print("\n search result", state['search_results'])

    # step reader agent
    print("\n" + " = " * 50)
    print("step 2 - Reader agent is retrieving source content ...")
    progress("reading", "Reading the most relevant source")
    print("=" * 50)

    reader_result = build_reader_agent().invoke({
        "messages": [("user",
                      f"based on the following search results about '{topic}' ,"
                      f"pick the most relevant URL and scrape it for deeper content.\n\n"
                      f"search Results : \n {state['search_results'][:500]}"
                      )]
    })

    state['scraped_content'] = reader_result['messages'][-1].content
    if not state["scraped_content"].strip():
        raise RuntimeError("The reader agent returned no source content.")
    print("\nscraped content \n ", state["scraped_content"])

    # write chain
    print("\n" + "=" * 50)
    print("step 3 - Writer is drafting the report ...")
    progress("writing", "Drafting your research report")
    print("=" * 50)

    research_combined = (
        f"SEARCH RESULTS : \n {state['search_results']} \n\n"
        f"DETAILED SCRAPED CONTENT : \n {state['scraped_content']}"
    )

    state["report"] = run_writer(topic, research_combined)
    if not state["report"].strip():
        raise RuntimeError("The writer agent returned an empty report.")

    print("\n final report\n", state["report"])

    # critic report
    print("\n" + "=" * 50)
    print("step 4 - Critic is reviewing the report ...")
    progress("reviewing", "Reviewing the report for quality")
    print("=" * 50)

    state["feedback"] = run_critic(
        content_type="research report",
        criteria="accuracy, clarity, completeness, evidence, and citations",
        language="English",
        context=f"Research topic: {topic}",
        content=state["report"],
    )
    if not state["feedback"].strip():
        raise RuntimeError("The critic agent returned an empty review.")

    print("\n critic report\n", state["feedback"])

    return state


if __name__ == "__main__":
    topic = input("\n Enter a research topic :")
    run_research_pipeline(topic)

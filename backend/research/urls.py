from django.urls import path
from . import views

urlpatterns = [
    path("health/", views.health),
    path("research/", views.research_list),
    path("research/<int:job_id>/", views.research_detail),
]

from langchain.tools import tool
import requests
from bs4 import BeautifulSoup
from tavily import TavilyClient
import os
from dotenv import load_dotenv
load_dotenv()


def _tavily_client():
    api_key = os.getenv("TAVILY_API_KEY")
    if not api_key:
        raise RuntimeError("TAVILY_API_KEY is missing. Add it to the project .env file.")
    return TavilyClient(api_key=api_key)

@tool
def web_search(query: str) -> str:
    """Search the web for recent and reliable information on a topic. Returns titles, urls and snippets"""

    results = _tavily_client().search(query=query, max_results=5)

    out = []
    for r in results['results']:
        out.append(
            f"Title: {r['title']}\nURL: {r['url']}\nSnippet: {r['content'][:300]}\n"
        ) 

    return "\n---- \n".join(out)


@tool 
def scrape_url(url: str) -> str:
    """Scrape and return clean text contect from a given url for deeper reading ."""

    try:
        resp = requests.get(url, timeout=8, headers={"User-Agent": "Mozilla/5.0"})
        soup = BeautifulSoup(resp.text, "html.parser")
        for tag in soup(["script", "style", "nav", "footer"]):
            tag.decompose()
        return soup.get_text(separator = " ", strip=True)[:3000]
    except Exception as e : 
        return f"Could not scrape URl : {str(e)}"

from langchain.agents import create_agent
from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from tools import web_search , scrape_url
import os
from dotenv import load_dotenv

load_dotenv()



#model setup
def get_llm():
    """Create the model lazily so Django can start without configured API keys."""
    if not os.getenv("GROQ_API_KEY"):
        raise RuntimeError("GROQ_API_KEY is missing. Add it to the project .env file.")
    return ChatGroq(
        model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
        temperature=0,
        max_tokens=2600,
        reasoning_effort="low",
        request_timeout=60,
        max_retries=1,
    )

#firstagent
def build_search_agent():
    return create_agent(
        model = get_llm(),
        tools = [web_search]
    )

#secound agent


def build_reader_agent():
    return create_agent(
        model = get_llm(),
        tools = [scrape_url]
    )


#writer chain


writer_prompt = ChatPromptTemplate.from_messages([
    ("system", "You are an expert research writer. Write clear, structured and insightful reports. "),
    ("human", """Write a detailed research report on the topic below,
    
    Topic : {topic}

    Research Gathered:
    {research}

    Structure the report with clear Markdown headings:
    # Introduction
    ## Key findings (at least 3 well-explained points)
    ## Conclusion
    ## Sources (list the URLs found in the research)
    Be detailed, factual, and professional.""")
])


def run_writer(topic: str, research: str) -> str:
    return (writer_prompt | get_llm() | StrOutputParser()).invoke({"topic": topic, "research": research})

#critic_chain 

critic_prompt = ChatPromptTemplate.from_messages([
    (
        "system",
        """You are a senior critic with deep experience reviewing {content_type}.
Your job is to give honest, specific and actionable criticism, not flattery.

Evaluation criteria:
{criteria}

Rules:
- Praise only what genuinely deserves praise, and say why.
- Be specific. Quote or point to the exact part you are criticizing.
- Rank problems by importance. Start with the most serious one.
- Every weakness must come with a concrete fix.
- If something is unclear or missing, state your assumption instead of guessing silently.
- Keep the tone direct and respectful, neither harsh nor sugar-coated.
- Do not rewrite the whole work unless asked. Show short examples only.

Respond in {language}, using exactly this structure:

## Verdict
One-line overall judgment, with a score out of 10.

## Top 3 Weaknesses
For each: the problem, why it matters, and how to fix it.

## Strengths
What works well and should be kept.

## Minor Issues
Small improvements, as short bullet points.

## Next Step
The single most valuable thing to do next."""
    ),
    (
        "human",
        """Please critique the following {content_type}.

Context about it: {context}

Content:
{content}"""
    ),
])

def run_critic(**kwargs) -> str:
    return (critic_prompt | get_llm() | StrOutputParser()).invoke(kwargs)

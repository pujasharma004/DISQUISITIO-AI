from langchain.agents import create_agent
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

from tool import web_search , scrape_url
import os 
from dotenv import load_dotenv
load_dotenv()

llm = ChatOllama(model="qwen2.5:7b", temperature=0)

def search_agent():
    return create_agent(
        model=llm,
        tools=[web_search]
    )

def reader_agent():
    return create_agent(
        model=llm,
        tools=[scrape_url]
    )

writer_prompt = ChatPromptTemplate.from_messages([
    ("system","you are an expert research writer. write clear, structured and insightful report"),
    ("human", """write a deatiled research report on the topic below.
    
    topic: {topic}
    
    research gathered:
    {research}
    
    Structure the report as :
    -introduction
    -key finding (minimum 3 well-explained points)
    - conclusion
    - source (List all URLs found in the research)
    
    Be detailed, factual and professional""")
])

writer_chain = writer_prompt|llm|StrOutputParser()

critic_prompt = ChatPromptTemplate.from_messages([
    ("system", "you are a sharp and constructive research critic. be rudly honest and specific without hallucination."),
    ("human", """Review the research report below and evaluate it strictly.
    
    report:
    {report}
    
    Respond in this exact format:
    
    score: x/10
    
    strengths:
    -...
    -...
    
    areas to improve:
    -...
    -...
    
    one line verdict:
    ..."""), 
])

critic_chain = critic_prompt | llm| StrOutputParser()
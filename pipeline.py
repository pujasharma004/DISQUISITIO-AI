from agents import search_agent, reader_agent, writer_chain, critic_chain

def run_research_pipeline(topic : str)->dict:
    state={}

    searching_agent = search_agent()
    search_result = searching_agent.invoke({
        "messages": [("user", f"find recent, reliable and detailed information about: {topic}")]
    })
    state["search_results"]= search_result['messages'][-1].content

    print("search result",state['search_results'])

    reading_agent = reader_agent()
    reading_result=reading_agent.invoke({
        "messages": [(
            "user", f"based on the following search results about     '{topic}'," f"pick the most relevent URL and scrape it for deeper content.\n\n" 
            f"search result:\n{state['search_results'][:800]}"
        )]
    })

    state['scraped_content']= reading_result['messages'][-1].content

    print("\nscraped content\n", state['scraped_content'])


    research_combined=(
        f"search result: \n{state['search_results']}\n\n"
        f"detailed scraped content: \n {state['scraped_content']}"
    )

    state["report"]=writer_chain.invoke({
        "topic": topic,
        "research": research_combined
    })

    print("\n final report\n", state['report'])

    state["feedback"]=critic_chain.invoke({
        "report": state['report']
    })

    print("\n critic report\n", state['feedback'])

    return state


if __name__ == "__main__":
    topic = input("\n enter a research topic:")
    run_research_pipeline(topic)
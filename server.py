"""
FastAPI backend for the research agent UI.

Install:  pip install fastapi uvicorn
Run:      python server.py          (or: uvicorn server:app --reload)
Open:     http://127.0.0.1:8000

It reuses your agents.py exactly as pipeline.py does, but runs the four
stages one by one and streams progress to the browser (Server-Sent Events),
so the UI can show which agent is working right now.
pipeline.py itself is untouched and still works in the terminal.
"""

import json
import os
import traceback

import uvicorn
from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from agents import search_agent, reader_agent, writer_chain, critic_chain

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
app = FastAPI(title="Research Desk")
app.mount("/static", StaticFiles(directory=os.path.join(BASE_DIR, "static")), name="static")


class ResearchRequest(BaseModel):
    topic: str = ""


def sse(event: str, data: dict) -> str:
    """Format one Server-Sent Event."""
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


def to_text(value) -> str:
    """Chains may return a str or a message object; always give the UI a str."""
    if isinstance(value, str):
        return value
    content = getattr(value, "content", None)
    return content if isinstance(content, str) else str(value)


@app.get("/")
def index():
    return FileResponse(os.path.join(BASE_DIR, "index.html"))


def research_stream(topic: str):
    """Sync generator: FastAPI runs it in a worker thread, so the blocking
    agent calls don't freeze the server."""
    state = {}
    current = "search"
    try:
        # 1) Search agent
        yield sse("step", {"step": "search", "status": "running"})
        result = search_agent().invoke({
            "messages": [("user", f"find recent, reliable and detailed information about: {topic}")]
        })
        state["search_results"] = to_text(result["messages"][-1].content)
        yield sse("result", {"key": "search_results", "content": state["search_results"]})
        yield sse("step", {"step": "search", "status": "done"})

        # 2) Reader agent
        current = "read"
        yield sse("step", {"step": "read", "status": "running"})
        result = reader_agent().invoke({
            "messages": [(
                "user",
                f"based on the following search results about '{topic}', "
                f"pick the most relevent URL and scrape it for deeper content.\n\n"
                f"search result:\n{state['search_results'][:800]}",
            )]
        })
        state["scraped_content"] = to_text(result["messages"][-1].content)
        yield sse("result", {"key": "scraped_content", "content": state["scraped_content"]})
        yield sse("step", {"step": "read", "status": "done"})

        # 3) Writer chain
        current = "write"
        yield sse("step", {"step": "write", "status": "running"})
        research_combined = (
            f"search result: \n{state['search_results']}\n\n"
            f"detailed scraped content: \n {state['scraped_content']}"
        )
        state["report"] = to_text(writer_chain.invoke({
            "topic": topic,
            "research": research_combined,
        }))
        yield sse("result", {"key": "report", "content": state["report"]})
        yield sse("step", {"step": "write", "status": "done"})

        # 4) Critic chain
        current = "critic"
        yield sse("step", {"step": "critic", "status": "running"})
        state["feedback"] = to_text(critic_chain.invoke({"report": state["report"]}))
        yield sse("result", {"key": "feedback", "content": state["feedback"]})
        yield sse("step", {"step": "critic", "status": "done"})

        yield sse("done", {})
    except Exception as exc:  # surface the failure in the UI
        traceback.print_exc()
        yield sse("step", {"step": current, "status": "error"})
        yield sse("error", {"message": f"{type(exc).__name__}: {exc}"})


@app.post("/api/research")
def research(req: ResearchRequest):
    topic = req.topic.strip()
    if not topic:
        return JSONResponse({"error": "Please enter a topic."}, status_code=400)

    return StreamingResponse(
        research_stream(topic),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",  # don't let proxies buffer the stream
        },
    )


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)

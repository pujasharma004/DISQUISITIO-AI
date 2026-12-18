# DISQUISITIO-AI
Multi-agent deep research AI system
# 🔬 Multi-Agent Deep Research AI System

An AI-powered **Multi-Agent Deep Research System** that automates the complete research process, from gathering real-time information from the web to generating structured research reports and evaluating their quality.

Instead of relying on a single AI agent, this project uses multiple specialized agents that collaborate sequentially to perform deep research on a given topic. Each agent is responsible for a specific stage of the research pipeline, making the process more organized, reliable, and comprehensive.

## 🚀 Project Overview

The system takes a research topic as input and automatically:

- Searches the web for recent and relevant information.
- Identifies reliable and updated sources using Tavily.
- Scrapes and extracts content from relevant web pages.
- Reads and analyzes the collected information.
- Generates a structured research report.
- Reviews and evaluates the generated report through a Critic Agent.

## ⚙️ How It Works

The system follows a sequential multi-agent workflow consisting of four specialized agents:

### 1. 🔎 Search Agent
- Searches the web for relevant and up-to-date information.
- Uses Tavily to discover useful research sources.
- Collects relevant URLs and search results.

### 2. 📖 Reader Agent
- Visits the selected web pages.
- Scrapes page content using Requests and BeautifulSoup.
- Extracts and processes relevant information for further analysis.

### 3. ✍️ Writer Agent
- Analyzes the collected research material.
- Organizes information into meaningful sections.
- Generates a detailed and structured research report.

### 4. 🧐 Critic Agent
- Reviews the generated research report.
- Evaluates the quality, relevance, and completeness of the content.
- Provides a critical review of the final output.

## 🖥️ Web Interface

The project includes an interactive Research Desk dashboard that allows users to:

- Enter any research topic and start the research process.
- Monitor the progress of individual agents.
- View the generated research report.
- Access the Critic Agent's review.
- Explore collected search results.
- Inspect scraped webpage content.
- Copy the final report or download it as a Markdown (`.md`) file.
- Switch between light and dark themes.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| Python | Core backend development |
| LangChain | Multi-agent orchestration and LLM integration |
| Ollama | Local LLM execution |
| Qwen2.5:7B | Language model for research and analysis |
| Tavily | Web search and source discovery |
| Requests | Fetching webpage content |
| BeautifulSoup | Web scraping and HTML parsing |
| HTML | Web interface structure |
| CSS | Dashboard styling and responsive design |
| JavaScript | Frontend interactions and dynamic updates |

## 🔄 Research Workflow

`User Input → Search Agent → Reader Agent → Writer Agent → Critic Agent → Final Research Report`

Each agent performs its assigned task and passes the relevant output to the next agent, creating an automated end-to-end deep research pipeline.

## 🎯 Key Features

- **Multi-Agent Architecture:** Multiple specialized AI agents collaborate to complete complex research tasks.
- **Automated Web Research:** Collects updated information from relevant online sources.
- **Web Scraping:** Extracts useful content from selected webpages.
- **AI-Powered Report Generation:** Produces organized and detailed research reports.
- **AI-Based Critic Review:** Evaluates the generated report.
- **Local LLM Integration:** Uses Ollama with Qwen2.5:7B for language-model processing.
- **Interactive Dashboard:** Displays agent execution status and research outputs.
- **Markdown Export:** Allows users to copy or download the final research report.

## 💡 Project Goal

The main goal of this project is to explore how multiple AI agents can work together to automate complex research tasks. By combining web search, webpage extraction, LLM-based analysis, report generation, and critical evaluation, the system provides an end-to-end automated deep research experience.


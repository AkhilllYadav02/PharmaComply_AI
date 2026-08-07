5–10  minutes demo video explaining:(2 video submission)

1- Working demonstration of all implemented AI tools and frontend features.
#

# Video 1: Application Demonstration (5-10 Minutes)

## Objective
Provide a working demonstration of all implemented AI tools and frontend features of the AI-Powered Customer Complaint Management System.

## Pre-requisites
- Have the frontend and backend servers running locally (`npm run dev` and `python main.py`).
- Have a sample complaint document ready (PDF or text). E.g., `Project Task.pdf` (if it contains complaint data) or a dummy complaint text like:
  *"On August 1st, 2026, John Doe reported that Batch ABC-123 of Paracetamol 500mg tablets expired on 2025-12-01 instead of the printed 2026-12-01. The pills were discolored. 50 boxes were affected. This is a critical issue as patient safety might be compromised."*

## Script & Walkthrough

### 1. Introduction (0:00 - 0:30)
- **Action**: Start on the main UI page of the application, showing both the Left Panel (Complaint Form) and Right Panel (AI Assistant).
- **Speech**: "Hello, in this video, I will demonstrate the AI-Powered Customer Complaint Management System. This tool automates the intake and processing of pharmaceutical quality complaints using AI."

### 2. File Upload & AI Extraction (0:30 - 2:00)
- **Action**: Point out the AI Assistant section on the right.
- **Speech**: "We start by uploading a raw complaint document. The system supports PDF, DOCX, TXT, or pasted text."
- **Action**: Drag and drop a sample complaint document into the upload zone (or paste text using the 'Paste Complaint Text' button).
- **Speech**: "Once uploaded, our AI agent processes the text in the background. It uses LangGraph and an LLM to intelligently extract structured data points."
- **Action**: Show the progress bar, and once complete, direct attention to the Left Panel.
- **Speech**: "Notice how the complaint form on the left has been automatically populated with the extracted details—like Customer Name, Product Name, Batch Number, and even an initial Severity and Priority assessment."

### 3. Missing Fields & Form Interaction (2:00 - 3:00)
- **Action**: If any fields were missed by the AI, point them out in the warning box on the right.
- **Speech**: "If the document is missing certain information, the AI intelligently flags these fields so the user can manually fill them out."
- **Action**: Show how the user can interact with the conversational AI chatbot at the bottom right.
- **Speech**: "Users can also interact with the AI Assistant via chat to update the form. For example, if I tell the AI, 'Set the Complaint Source to Email'..."
- **Action**: Type "Set the Complaint Source to Email" in the chat and send.
- **Speech**: "The AI understands the intent and updates the form directly."

### 4. AI Copilot Tools - Bonus Features (3:00 - 5:30)
- **Action**: Expand the "AI COPILOT TOOLS" section in the right panel.
- **Speech**: "Beyond data extraction, this system features several advanced AI Copilot tools designed for Quality Assurance professionals."

  - **Action**: Click **Completeness Check**.
  - **Speech**: "First, the Completeness Check evaluates if the complaint contains all necessary information for a regulatory investigation, giving a score and qualitative assessment."

  - **Action**: Click **Root Cause Analysis**.
  - **Speech**: "Next, the Root Cause Analysis tool suggests primary causes and contributing factors based on the complaint details."

  - **Action**: Click **CAPA Recommendation**.
  - **Speech**: "We also have a CAPA (Corrective and Preventive Action) generator, which recommends immediate, corrective, and preventive actions."

  - **Action**: Click **Risk Classification**.
  - **Speech**: "The Risk Classification tool performs a multi-dimensional risk assessment, scoring patient safety, regulatory impact, and business impact."

  - **Action**: Click **Complaint Summary**.
  - **Speech**: "Finally, the Complaint Summary generates a concise, professional executive summary suitable for QMS documentation."

### 5. Conclusion (5:30 - 6:00)
- **Action**: Click the "Save Complaint" button on the form.
- **Speech**: "Once the QA specialist has reviewed the extracted data and the AI insights, they can save the complaint to the database. That concludes the functional demonstration of the application. Thank you."



2- Demonstrate and explain the code by walking through the complete end-to-end workflow, starting from the user's input (prompt or PDF/email upload) in the frontend, showing the relevant frontend code, API endpoints, backend processing, AI/LangGraph workflow, and finally how the response populates the Log Customer Complaint form and AI Copilot Risk Assessment.

#


# Video 2: End-to-End Workflow & Code Walkthrough (5-10 Minutes)

## Objective
Demonstrate and explain the code by walking through the complete end-to-end workflow, starting from the user's input, showing frontend code, API endpoints, backend processing, AI/LangGraph workflow, and finally how the response populates the form and AI Copilot Risk Assessment.

## Pre-requisites
- IDE (e.g., VS Code) open with the project.
- Have the application running to show the UI briefly alongside the code.
- Familiarity with the specific files:
  - Frontend: `AIAssistant.tsx`, `ComplaintForm.tsx`, `assistantSlice.ts`, `formSlice.ts`
  - Backend API: `routes.py`
  - Backend AI/Graph: `graph.py`, `nodes.py`, `state.py`

## Script & Walkthrough

### 1. Introduction & The Frontend Trigger (0:00 - 1:30)
- **Speech**: "In this second video, I will walk you through the codebase to explain the end-to-end workflow of our AI complaint management system."
- **Action**: Open the running app. Show the file dropzone in the right panel.
- **Speech**: "The workflow begins here on the frontend, where a user uploads a PDF, DOCX, or enters text."
- **Action**: Switch to the IDE. Open `frontend/src/components/AIAssistant.tsx`. Highlight the `handleUpload` function (around line 281).
- **Speech**: "In `AIAssistant.tsx`, the `handleUpload` function captures the file or text. It manages the file size validation and updates the Redux state to show the extraction progress bar. It then creates a `FormData` object and sends a POST request to our backend `/api/extract` endpoint."

### 2. Backend API - Entry & Document Parsing (1:30 - 3:00)
- **Action**: Open `backend/api/routes.py`. Scroll to the `/extract` endpoint (around line 71).
- **Speech**: "On the backend, the request hits the `/extract` route in `routes.py`. This endpoint is responsible for handling the incoming file."
- **Action**: Highlight the parsing logic (`_extract_text_from_pdf` and `_extract_text_from_docx` usage).
- **Speech**: "Depending on the file type, it uses libraries like `PyMuPDF` for PDFs or `python-docx` for Word documents to extract all readable text into a single string. Once we have the raw text, we initialize the state dictionary for our LangGraph workflow."

### 3. AI Workflow with LangGraph (3:00 - 5:30)
- **Action**: Still in `routes.py`, highlight the line: `final_state = agent_app.invoke(initial_state)` (around line 139).
- **Speech**: "This is where the magic happens. We invoke our compiled LangGraph application (`agent_app`) with the `initial_state`. Let's look at how that graph is constructed."
- **Action**: Open `backend/agent/graph.py`.
- **Speech**: "In `graph.py`, we define a `StateGraph`. The workflow is simple but powerful: it moves from an `extract` node to an `assess` node, and then ends. This ensures a predictable, multi-step AI reasoning process."
- **Action**: Open `backend/agent/nodes.py`.
- **Speech**: "If we look at `nodes.py`, the `extract_information` function acts as our first node. It uses Groq with Llama 3 to perform structured extraction using Langchain's `with_structured_output`. It attempts to fill all fields defined in our Pydantic schema."
- **Action**: Scroll to the `assess_risk` function in `nodes.py` (around line 109).
- **Speech**: "The second node, `assess_risk`, acts as a validation and refinement step. If the initial LLM output provided invalid or generic severity/priority values, this node makes a secondary, highly-focused LLM call to rigorously assess the risk based solely on the complaint description."
- **Speech**: "Once LangGraph finishes, it returns the `final_state` back to the `/extract` route."

### 4. Updating the Frontend State (5:30 - 7:00)
- **Action**: Switch back to `frontend/src/components/AIAssistant.tsx`. Highlight the response handling in `handleUpload` (around line 318): `dispatch(updateAll(extracted)); dispatch(setMissingFields(missingFields ?? []));`
- **Speech**: "Back in the frontend, once the API responds with the extracted data, we dispatch actions to our Redux store."
- **Action**: Briefly open `frontend/src/store/formSlice.ts` to show the `updateAll` action.
- **Speech**: "The `updateAll` action updates the global `form` state with all the AI-extracted values. Because our React components are connected to this Redux store..."
- **Action**: Open `frontend/src/components/ComplaintForm.tsx`.
- **Speech**: "...the `ComplaintForm.tsx` immediately reflects these changes in the UI inputs."

### 5. Bonus Feature: AI Copilot Risk Assessment (7:00 - 9:00)
- **Action**: Switch to `frontend/src/components/AIAssistant.tsx` and highlight the `handleRiskClassify` function and the Copilot button mapping.
- **Speech**: "Finally, let's trace one of the bonus AI Copilot tools: the Risk Classification. When the user clicks the Risk Classification button, it triggers an API call to `/api/ai/risk-classify`, passing the current form state."
- **Action**: Open `backend/api/routes.py` and scroll to the `/ai/risk-classify` route (around line 371).
- **Speech**: "This route initializes a specialized graph state and calls the `classify_risk` function."
- **Action**: Open `backend/agent/nodes.py` and scroll to `classify_risk` (around line 424).
- **Speech**: "The `classify_risk` node constructs a detailed prompt asking the LLM to act as an ICH Q9 expert. It demands a highly structured JSON response scoring patient safety, regulatory impact, and business impact. This robustly parsed JSON is returned to the frontend, which then renders the detailed risk matrix UI."

### 6. Conclusion (9:00 - 9:30)
- **Speech**: "And that covers the entire end-to-end journey: from document upload, through API parsing and LangGraph multi-step processing, all the way back to dynamic Redux state updates in the UI. Thank you."

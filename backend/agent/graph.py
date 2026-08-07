from langgraph.graph import StateGraph, END
from agent.state import GraphState
from agent.nodes import extract_information, assess_risk

# Initialize the state graph
workflow = StateGraph(GraphState)

# Add nodes
workflow.add_node("extract", extract_information)
workflow.add_node("assess", assess_risk)

# Add edges
workflow.set_entry_point("extract")
workflow.add_edge("extract", "assess")
workflow.add_edge("assess", END)

# Compile the graph
app = workflow.compile()

// Traduce la entrada de un hook de Claude Code a una observación mínima. Todo lo demás (prompts,
// argumentos y resultados de herramientas, rutas, transcripciones) se descarta aquí.
const KINDS: Record<string, string> = {
  SessionStart: "session_start", SessionEnd: "session_end", SubagentStart: "subagent_start",
  SubagentStop: "subagent_stop", PreToolUse: "tool_start", PostToolUse: "tool_end", Stop: "stop",
};

const string = (value: unknown): string | undefined => (typeof value === "string" && value ? value : undefined);

export function normalize(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const data = input as Record<string, unknown>;
  const kind = KINDS[string(data.hook_event_name) ?? ""];
  const sessionId = string(data.session_id);
  if (!kind || !sessionId) return null;
  const agentRef = string(data.agent_id);
  return {
    sessionId,
    kind,
    agentRef,
    // Sin agent_id es la sesión principal, aunque se haya arrancado con --agent.
    agentType: agentRef ? string(data.agent_type) : undefined,
    tool: string(data.tool_name),
    toolUseId: string(data.tool_use_id),
    model: string(data.model),
  };
}

/** Avatar provisional (inicial y color del agente). Sustituible sin tocar quien lo usa. */
export function AgentAvatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-lg border-2 bg-bg font-semibold"
      style={{ width: size, height: size, borderColor: color }}
    >
      {name.slice(0, 1)}
    </span>
  );
}

import type { ChatLine } from '../core/store';

export function ChatLog({ lines, inset }: { lines: ChatLine[]; inset: boolean }) {
  return (
    <div className={`chat-log${inset ? ' is-inset' : ''}`} aria-live="polite">
      {lines.map(line => (
        <p key={line.key}>
          <b style={{ color: line.color }}>{line.author}:</b> {line.text}
        </p>
      ))}
    </div>
  );
}

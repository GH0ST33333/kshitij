import { useMessage } from '../lib/message.ts';
import { site } from '../site.config.ts';

/** Two choices write the message. The visitor sends it from their own app. */
export function Message({ topic }: { topic?: number }) {
  const { learners } = site;
  const msg = useMessage(topic);
  return (
    <div className="demo">
      <p className="demo-t">{learners.stagesLabel}</p>
      <div className="chips">
        {learners.stages.map((s, i) => (
          <button key={s} type="button" aria-pressed={msg.stage === i} onClick={() => msg.setStage(i)}>
            {s}
          </button>
        ))}
      </div>
      <p className="demo-t mt-6">{learners.topicsLabel}</p>
      <div className="chips">
        {learners.topics.map((t, i) => (
          <button key={t.label} type="button" aria-pressed={msg.topic === i} onClick={() => msg.setTopic(i)}>
            {t.label}
          </button>
        ))}
      </div>
      <p className="mt-6 border-t border-line pt-5 font-mono text-[1.125rem] leading-relaxed tracking-tight" aria-live="polite">
        {msg.text}
      </p>
      <div className="mt-5 flex flex-wrap gap-2.5">
        {msg.whatsapp && (
          <a className="btn fill" href={msg.whatsapp} target="_blank" rel="noopener noreferrer">
            Send on WhatsApp
          </a>
        )}
        {msg.email && (
          <a className="btn" href={msg.email}>
            Send as email
          </a>
        )}
        <button type="button" className={msg.whatsapp || msg.email ? 'btn' : 'btn fill'} onClick={msg.copy}>
          {msg.copied ? 'Copied' : 'Copy message'}
        </button>
      </div>
      <p className="demo-n">
        {learners.promise}
        {!msg.whatsapp && ' WhatsApp and email open from here once they are added.'}
      </p>
    </div>
  );
}

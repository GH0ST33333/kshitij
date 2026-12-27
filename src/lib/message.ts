import { useState } from 'react';
import { site } from '../site.config.ts';
import { emailHref, whatsappHref } from './links.ts';

/** The message a visitor builds from two choices, and the ways to send it. */
export function useMessage(first = 2) {
  const { learners, contact } = site;
  const [stage, setStage] = useState(0);
  const [topic, setTopic] = useState(first);
  const [copied, setCopied] = useState(false);
  const text = learners.message.replace('{stage}', learners.stages[stage]).replace('{topic}', learners.topics[topic].phrase);
  const whatsapp = whatsappHref(contact.whatsapp, text);
  const email = emailHref(contact.email, 'A question about my next step', text);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  return { stage, setStage, topic, setTopic, text, whatsapp, email, copy, copied };
}

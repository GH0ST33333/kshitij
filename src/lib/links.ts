import type { SiteConfig } from './config-types.ts';

export const isPlaceholder = (value: string | undefined | null) => !value || /YOUR_/i.test(value);

export interface ContactLink {
  id: 'whatsapp' | 'linkedin' | 'github' | 'email' | 'advisorProfile';
  label: string;
  /** Empty while the config still holds a placeholder. */
  href: string;
  display: string;
}

export const whatsappHref = (number: string, text?: string) =>
  isPlaceholder(number)
    ? ''
    : `https://wa.me/${number.replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

export const emailHref = (address: string, subject?: string, body?: string) => {
  if (isPlaceholder(address)) return '';
  const query = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`]
    .filter(Boolean)
    .join('&');
  return `mailto:${address}${query ? `?${query}` : ''}`;
};

const prettyUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

const prettyNumber = (n: string) => {
  const d = n.replace(/\D/g, '');
  return d.length === 12 && d.startsWith('91') ? `+91 ${d.slice(2, 7)} ${d.slice(7)}` : `+${d}`;
};

export function contactLinks({ contact, employer }: SiteConfig): ContactLink[] {
  const web = (id: ContactLink['id'], label: string, url: string): ContactLink =>
    isPlaceholder(url) ? { id, label, href: '', display: '' } : { id, label, href: url, display: prettyUrl(url) };
  return [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: whatsappHref(contact.whatsapp),
      display: isPlaceholder(contact.whatsapp) ? '' : prettyNumber(contact.whatsapp),
    },
    web('linkedin', 'LinkedIn', contact.linkedin),
    web('github', 'GitHub', contact.github),
    {
      id: 'email',
      label: 'Email',
      href: emailHref(contact.email),
      display: isPlaceholder(contact.email) ? '' : contact.email,
    },
    web('advisorProfile', `${employer} advisor profile`, contact.advisorProfile),
  ];
}

import { systemPrompt } from './personas.js';
import { questionText, seriesOf } from './series.js';
import { detectCrisis } from './safety.js';

const MAX_MESSAGES = 60;

/**
 * Rakentaa tekoälylle menevän viestilistan koko istunnosta: roolit vuorottelevat,
 * ensimmäinen on käyttäjältä ja nostetut kortit näkyvät osana keskustelua.
 */
export function buildPayload(session, { memory = '' } = {}) {
  const turns = [];
  for (const m of session.messages) {
    if (m.role === 'help') continue;
    const role = m.role === 'user' ? 'user' : 'assistant';
    const content = m.role === 'card' ? questionText(m.index, session.persona, session.series) : m.text;
    if (turns.at(-1)?.role === role) turns.at(-1).content += `\n\n${content}`;
    else turns.push({ role, content });
  }
  const recent = turns.slice(-MAX_MESSAGES);
  if (recent[0]?.role !== 'user') recent.unshift({ role: 'user', content: '(Istunto alkaa.)' });

  const card = session.messages.findLast((m) => m.role === 'card');
  const crisis = session.messages.filter((m) => m.role === 'user').slice(-3).some((m) => detectCrisis(m.text))
    || session.messages.slice(-6).some((m) => m.role === 'help' && m.kind === 'unsure');
  return [
    { role: 'system', content: systemPrompt(session.persona, { question: card ? questionText(card.index, session.persona, session.series) : '', memory, crisis, deck: seriesOf(session.series) }) },
    ...recent,
  ];
}

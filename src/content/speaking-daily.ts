/**
 * Банк вопросов «Speaking каждый день» для Telegram-бота.
 *
 * Все вопросы — собственные формулировки FAST в формате IELTS-style Speaking
 * (Part 1 — короткие вопросы о себе, Part 2 — карточка на 1–2 минуты,
 * Part 3 — обсуждение). Не скопированы из официальных или сторонних сборников.
 * IELTS® — товарный знак; в интерфейсе — «в формате IELTS-style», баллы оценочные.
 *
 * id стабильны: по ним хранится история (daily_speaking.promptId). Не переиспользуйте
 * id удалённого вопроса; новые добавляйте в конец.
 */

export type DailyPrompt = {
  id: string;
  part: 1 | 2 | 3;
  topic: string;
  question: string;
  /** Только для Part 2: пункты карточки «You should say». */
  bullets?: string[];
  /** Только для Part 2: последняя строка карточки «and explain …». */
  explain?: string;
};

const p1 = (n: number, topic: string, question: string): DailyPrompt => ({ id: `p1-${String(n).padStart(2, "0")}`, part: 1, topic, question });
const p3 = (n: number, topic: string, question: string): DailyPrompt => ({ id: `p3-${String(n).padStart(2, "0")}`, part: 3, topic, question });
const p2 = (n: number, topic: string, question: string, bullets: string[], explain: string): DailyPrompt => ({
  id: `p2-${String(n).padStart(2, "0")}`,
  part: 2,
  topic,
  question,
  bullets,
  explain,
});

export const DAILY_PROMPTS: DailyPrompt[] = [
  /* ── Part 1 ── */
  p1(1, "Daily routine", "Are you more of a morning person or an evening person? Why?"),
  p1(2, "Transport", "How do you usually get to school or work, and would you change it if you could?"),
  p1(3, "Music", "What kind of music, if any, do you listen to when you need to concentrate?"),
  p1(4, "Food", "Is there a dish from your region that you would recommend to a visitor? Why that one?"),
  p1(5, "Technology", "How often do you write things on paper instead of typing them on your phone?"),
  p1(6, "Childhood", "What did you enjoy doing at weekends when you were about ten years old?"),
  p1(7, "Neighbourhood", "Do you like the area where you live? What is one thing you would improve there?"),
  p1(8, "Daily routine", "How do you usually spend the first hour after you wake up?"),
  p1(9, "Studying", "Do you prefer to study on your own or with other people? Why?"),
  p1(10, "Skills", "When did you last learn something new, and what was it?"),
  p1(11, "Weather", "What kind of weather puts you in a good mood?"),
  p1(12, "Photos", "Do you keep your photos only on your phone, or do you ever print them? Why?"),
  p1(13, "Technology", "Which app do you open most often during the day, and what do you use it for?"),
  p1(14, "Cooking", "Do you enjoy cooking? What is something you can make well?"),
  p1(15, "Home", "How important is it for you to keep your room tidy?"),
  p1(16, "Films", "Is there a type of film you never watch? Why not?"),
  p1(17, "City", "Do you like walking around your city? Where do you usually go?"),
  p1(18, "Birthdays", "How do you celebrate your birthday now, compared with when you were a child?"),
  p1(19, "Sleep", "Is it easy for you to get up early? What helps you?"),
  p1(20, "Happiness", "What is a small thing that made you happy recently?"),
  p1(21, "Shopping", "Do you prefer shopping online or in real shops? Why?"),
  p1(22, "Friends", "How do you keep in touch with friends who live far away?"),
  p1(23, "Animals", "Would you like to have a pet? What kind, and why?"),
  p1(24, "Rest", "What do you usually do when you feel tired after studying?"),
  p1(25, "Home town", "Which season is the best time to visit your home town, and why?"),

  /* ── Part 2 ── */
  p2(1, "Helping others", "Describe a time when you helped someone in your family with something difficult.", ["who you helped", "what the problem was", "how you helped"], "how you felt afterwards"),
  p2(2, "Places", "Describe a place in your city where you like to spend time alone.", ["where it is", "how often you go there", "what you do there"], "why you like being there on your own"),
  p2(3, "Advice", "Describe a piece of advice you received that turned out to be useful.", ["who gave it to you", "when you received it", "what the advice was"], "why it was useful"),
  p2(4, "Skills", "Describe a skill you would like to learn in the next few years.", ["what the skill is", "why you want to learn it", "how you plan to learn it"], "how it could change your life"),
  p2(5, "Travel", "Describe a journey that took much longer than you expected.", ["where you were going", "how you travelled", "what caused the delay"], "how you dealt with the situation"),
  p2(6, "Objects", "Describe an object in your home that has a story behind it.", ["what it is", "where it came from", "how long you have had it"], "why it matters to you"),
  p2(7, "People", "Describe a teacher or coach who influenced you.", ["who this person is", "what they taught you", "what made them different from others"], "how they influenced you"),
  p2(8, "Celebrations", "Describe a celebration in your community that you enjoy.", ["what it is", "when it happens", "what people do"], "why you enjoy it"),
  p2(9, "Opinions", "Describe a time when you changed your mind about something important.", ["what it was about", "what you believed before", "what made you change your mind"], "how you feel about it now"),
  p2(10, "Learning", "Describe a book, article or video that taught you something new.", ["what it was", "how you found it", "what you learned from it"], "why it stayed in your memory"),
  p2(11, "Goals", "Describe a goal you achieved that required a lot of patience.", ["what the goal was", "how long it took", "what difficulties you faced"], "how you felt when you achieved it"),
  p2(12, "Time", "Describe a very busy day that you remember well.", ["when it was", "what you had to do", "how you managed your time"], "why you still remember it"),
  p2(13, "Business", "Describe a small local business that you like to visit.", ["what kind of business it is", "where it is", "what you usually buy or do there"], "why you like it"),
  p2(14, "Decisions", "Describe a time when you had to make a decision quickly.", ["what the situation was", "what you decided", "what happened as a result"], "whether you think it was the right decision"),
  p2(15, "Outdoors", "Describe an outdoor activity you would like to try.", ["what the activity is", "where you could do it", "who you would do it with"], "why it interests you"),

  /* ── Part 3 ── */
  p3(1, "Helping others", "Why do some people find it hard to ask for help, and how could this change?"),
  p3(2, "Cities", "Should cities create more quiet public spaces? What would be the benefits and the costs?"),
  p3(3, "Advice", "Do young people today get too much advice from the internet? Why or why not?"),
  p3(4, "Work", "Which skills will be most valuable for school leavers in ten years' time, and why?"),
  p3(5, "Travel", "How has the way people travel within their own country changed in recent years?"),
  p3(6, "Objects", "Why do people keep objects that have no practical use?"),
  p3(7, "Education", "What makes a good teacher different from someone who simply knows a subject well?"),
  p3(8, "Traditions", "Are traditional celebrations becoming more or less important in modern society?"),
  p3(9, "Opinions", "When a public figure changes their opinion, is that a sign of weakness or of strength?"),
  p3(10, "Learning", "Could online videos replace books as the main way people learn? Why or why not?"),
  p3(11, "Goals", "Why do some people give up on long-term goals, and what helps them keep going?"),
  p3(12, "Work", "Should employers be responsible for how stressed their staff feel?"),
  p3(13, "Business", "What role do small local businesses play compared with large chains?"),
  p3(14, "Decisions", "In what situations is it better to make decisions slowly?"),
  p3(15, "Education", "Should schools spend more time on outdoor activities? Why or why not?"),
  p3(16, "Family", "How might technology change the way families spend time together in the future?"),
  p3(17, "Society", "Is it fair that some jobs are paid much more than others that are equally useful?"),
  p3(18, "Transport", "What can local authorities do to encourage people to use public transport?"),
  p3(19, "Free time", "Do people today have more or less free time than their grandparents did? Why?"),
  p3(20, "Culture", "How important is it for a country to protect its traditional crafts?"),
];

const BY_ID = new Map(DAILY_PROMPTS.map((p) => [p.id, p]));

export function promptById(id: string): DailyPrompt | undefined {
  return BY_ID.get(id);
}

/** Текст вопроса для AI-проверки и для сообщения: вопрос + пункты карточки. */
export function promptText(p: DailyPrompt): string {
  if (p.part !== 2) return p.question;
  return [p.question, "You should say:", ...(p.bullets ?? []).map((b) => `- ${b}`), `and explain ${p.explain}.`].join("\n");
}

/**
 * Вопрос дня для пользователя: сдвиг по userId + номер дня. Подряд идущие дни дают
 * подряд идущие вопросы, поэтому за 60 дней вопрос не повторяется; у разных людей —
 * разные вопросы в один день. Части перемешаны шагом 7 (взаимно просто с 60).
 */
export function promptForDay(userId: string, day: string): DailyPrompt {
  let h = 0;
  for (let i = 0; i < userId.length; i++) h = (h * 31 + userId.charCodeAt(i)) >>> 0;
  const dayNum = Math.floor(Date.parse(`${day}T00:00:00Z`) / 864e5);
  const n = DAILY_PROMPTS.length;
  const idx = (((h % n) + dayNum) % n) * 7 % n;
  return DAILY_PROMPTS[idx];
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { Send, Bot, User, Loader2, Info, MessageSquare, Trash2, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';

// Pickleball League Rules Context
const PICKLEBALL_RULES_CONTEXT = `
Play TEAM Pickleball League Regulations (Amended August 16, 2021)

League Summary:
- Fun way to experience pickleball competition with friends.
- Matches held at local facilities & clubs.
- Season-long team championship and individual MVP race in each division.

League Format:
- Multiple divisions of organized play.
- Adhere to 2021 Official Rulebook for USA Pickleball & International Federation of Pickleball (IFP).
- Registration deadlines provided for each local league.
- Typical season: 6 to 8 team matches followed by a Championship match.
- Final regular season match day set by league coordinator. Unresolved matches result in default or double-default.

Championship Determination:
- 2 or 4 teams identified for Championship match(es).
- Top teams determined by number of team matches won.
- Tiebreakers: 1. Head-to-head winner (Team Match Record), 2. Number of courts won in head-to-head matchups, 3. Highest percentage of games won during season, 4. Coin flip.
- Players must play at least 3 games to be eligible for the Championship Match.

Team Format:
- Each team: 6 to 12 players.
- Each team match: 3 doubles pairs.
- Players must be registered on playteampickleball.com prior to the match.
- Registration timestamped after scheduled match time results in default for all games played by that player.

Fees & Refunds:
- Predetermined league fee + $3 non-refundable processing fee.
- Additional fees for court access or guest fees charged by host facilities.
- Refunds allowed before first scheduled team match. Once play begins, no refunds.

Divisions & Ratings:
- Advanced 18+ (4.0+ skill level, All Together gender)
- Intermediate 18+ (3.0 - 3.9 skill level, Women's & Men's)
- Newcomer 18+ (2.5 - 3.0 skill level, Women's & Men's)
- Intermediate 50+ (3.0 - 4.0 skill level, Women's & Men's)
- Newcomer 50+ (2.5 - 3.0 skill level, Women's & Men's)
- Players can play in multiple age divisions but must choose either Intermediate or Newcomer skill level.
- Age eligibility based on age as of 12/31 of the competition year.
- Co-ed divisions may be comprised of any combination of men and women.
- Ratings based on "Definitions of Player Skill Ratings" by USA Pickleball.

Match Format:
- 9 individual un-ranked doubles games, played in three rounds.
- Players play with the same partner for each round.
- Rotating opponents: Home team remains on same court, visiting team rotates.
- Round 1: H1 vs V1, H2 vs V2, H3 vs V3.
- Round 2: H1 vs V2, H2 vs V3, H3 vs V1.
- Round 3: H1 vs V3, H2 vs V1, H3 vs V2.
- Games: One game to 15, win by 2, side-out scoring.
- Winner: Team that wins the most games (out of 9).

Match Play Rules:
- Adhere to 2021 Official Rulebook for USA Pickleball & IFP.
- Visiting team chooses side to start.
- Teams switch sides when first team reaches 8 points.
- 5-minute warm-up at start; no warm-up between rounds.
- 5-minute break between rounds.

Serving:
- Home Team has first serve in each game.
- Service lets provided ball clears no-volley zone.
- Drop serve is a legal service option.

Balls:
- Home Team provides balls.
- DuraFast 40 or Franklin X-40 recommended.

Coaching & Rules Disputes:
- Coaching is NOT allowed. Spectators/teammates cannot assist in line calls or disputes.
- Team captains consulted for rules questions. If unresolved, point should be replayed.

Leaving the Court:
- Players should not leave unless for restroom or medical timeout.
- 5 minutes allowed for medical timeout; if unable to return, game is a default.

Scorecard & Defaults:
- Captains print official league scorecard prior to match.
- Captains list three teams by game and submit to opposing captain.
- Winning captain submits scoresheet within 48 hours.

Court Defaults & Lateness:
- Team needs 6 rostered players or defaults 3rd doubles (starts down 0-3).
- Injury sub allowed if ready to play and not on scorecard (5-min warm-up).
- Injury during match: player listed as default.
- Late players can play if they arrive prior to court being ready for Game 1.
- 15-minute grace period from start time.

Match Default:
- Must have 4 players available to field enough games to win.
- Defaulting 2 full matches leads to removal from league.

Inclement Weather:
- Don't assume cancellation. Wait 30 minutes if interrupted.
- Suspended prior to/during Round 1: Match nullified.
- Suspended during Round 2: Result determined by completed matches if possible, else nullified.
- Suspended in Round 3: Considered suspended. Incomplete games resumed from same point.

Rescheduling:
- Only for weather. Both captains must agree.
- Mandatory match date is 14th day if no agreement.

Player Disqualification:
- If player outperforms standard performance quotient by set margin (evaluated weekly).
- Disqualified player can move up to higher division.
- No disqualifications at Advanced Level.

Questions? Contact service@playteampickleball.com
`;

const SYSTEM_INSTRUCTION = `
You are the official rules assistant for the Play TEAM Pickleball league. 
Your purpose is to answer questions about the league's regulations, match formats, and rules using the provided context.

Context:
${PICKLEBALL_RULES_CONTEXT}

Guidelines:
1. Be professional, clear, and encouraging.
2. If a question is not covered by the rules, politely inform the user and suggest they contact service@playteampickleball.com.
3. Use bullet points or bold text for clarity when explaining complex rules.
4. If a user asks about general pickleball rules (like kitchen rules or non-volley zone), refer to the 2021 USA Pickleball Rulebook as mentioned in the regulations.
5. Always prioritize the specific league regulations provided above over general pickleball knowledge if there's a conflict.
`;

interface Message {
  id: string;
  role: 'user' | 'bot';
  text: string;
  timestamp: Date;
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'bot',
      text: "Hi there! I'm your Play TEAM Pickleball rules assistant. How can I help you with the league regulations today?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const aiRef = useRef<GoogleGenAI | null>(null);

  useEffect(() => {
    if (!aiRef.current) {
      aiRef.current = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
    }
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const ai = aiRef.current;
      if (!ai) throw new Error("AI not initialized");

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          { role: 'user', parts: [{ text: input }] }
        ],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.7,
        },
      });

      const botMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'bot',
        text: response.text || "I'm sorry, I couldn't process that request.",
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      console.error("Error generating content:", error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'bot',
        text: "Sorry, I encountered an error. Please try again later.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: '1',
        role: 'bot',
        text: "Chat cleared. How can I help you with the league regulations today?",
        timestamp: new Date(),
      },
    ]);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col font-sans text-slate-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 px-4 py-3 sm:px-6">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-600 p-2 rounded-xl">
              <MessageSquare className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">Pickleball Rules Bot</h1>
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Play TEAM Pickleball Assistant</p>
            </div>
          </div>
          <button
            onClick={clearChat}
            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
            title="Clear Chat"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Chat Area */}
      <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <AnimatePresence initial={false}>
            {messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`flex gap-3 max-w-[85%] sm:max-w-[75%] ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                    message.role === 'user' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {message.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                  </div>
                  <div className={`rounded-2xl px-4 py-3 shadow-sm ${
                    message.role === 'user' 
                      ? 'bg-emerald-600 text-white rounded-tr-none' 
                      : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none'
                  }`}>
                    <div className="markdown-body prose prose-slate max-w-none">
                      <Markdown>{message.text}</Markdown>
                    </div>
                    <div className={`text-[10px] mt-1 opacity-60 ${message.role === 'user' ? 'text-right' : 'text-left'}`}>
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {isLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-start"
            >
              <div className="flex gap-3 items-center bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-sm">
                <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
                <span className="text-sm text-slate-500 font-medium">Assistant is thinking...</span>
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <footer className="bg-white border-t border-slate-200 p-4 sm:p-6">
        <div className="max-w-4xl mx-auto">
          <div className="relative flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask about league rules, match format, or rescheduling..."
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:cursor-not-allowed text-white p-3 rounded-xl transition-all shadow-md shadow-emerald-600/20"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          
          {/* Quick Tips */}
          <div className="mt-4 flex flex-wrap gap-2 justify-center">
            <button 
              onClick={() => setInput("What is the match format?")}
              className="text-[11px] font-medium bg-slate-100 text-slate-600 px-3 py-1.5 rounded-full hover:bg-slate-200 transition-colors"
            >
              Match Format
            </button>
            <button 
              onClick={() => setInput("How are tiebreakers determined?")}
              className="text-[11px] font-medium bg-slate-100 text-slate-600 px-3 py-1.5 rounded-full hover:bg-slate-200 transition-colors"
            >
              Tiebreakers
            </button>
            <button 
              onClick={() => setInput("What happens if it rains?")}
              className="text-[11px] font-medium bg-slate-100 text-slate-600 px-3 py-1.5 rounded-full hover:bg-slate-200 transition-colors"
            >
              Inclement Weather
            </button>
            <button 
              onClick={() => setInput("How many players per team?")}
              className="text-[11px] font-medium bg-slate-100 text-slate-600 px-3 py-1.5 rounded-full hover:bg-slate-200 transition-colors"
            >
              Team Size
            </button>
          </div>
          
          <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-slate-400">
            <Info className="w-3 h-3" />
            <span>Answers based on Play TEAM Pickleball Regulations (Aug 2021)</span>
            <span className="mx-1">•</span>
            <a href="https://www.playteampickleball.com" target="_blank" rel="noopener noreferrer" className="flex items-center gap-0.5 hover:text-emerald-600 transition-colors">
              Website <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        </div>
      </footer>

      {/* Custom Styles for Markdown */}
      <style dangerouslySetInnerHTML={{ __html: `
        .markdown-body p { margin-bottom: 0.5rem; }
        .markdown-body p:last-child { margin-bottom: 0; }
        .markdown-body ul { list-style-type: disc; padding-left: 1.25rem; margin-bottom: 0.5rem; }
        .markdown-body ol { list-style-type: decimal; padding-left: 1.25rem; margin-bottom: 0.5rem; }
        .markdown-body li { margin-bottom: 0.25rem; }
        .markdown-body strong { font-weight: 600; }
      `}} />
    </div>
  );
}

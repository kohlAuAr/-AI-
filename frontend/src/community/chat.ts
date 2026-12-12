import { reactive, watch } from 'vue';
import { business, businessMode } from '../prototype/business';
import { request, errorMessage, type Reply, type Turn } from '../api';

export const chatState = reactive({ conversationId: '', turns: [] as Turn[], sessions: [] as { id: string; createdAt: string }[], busy: false, loading: false, error: '', sessionError: '' });
// 纯前端意图分流：仅拦截明确要求“生成/策划/创建/发布活动”的请求，避免直接撞后端只读校验报 502。
const QUERY_INTENT = /(怎么|如何|怎样|为什么|哪里|在哪|哪些|有什么|什么|是否|能不能|可不可以|吗[？?]?$|流程|规则|制度|条件|要求|规定|注意|通知|查询|查看|查找|检索|查阅|列出|列表|看看|已发布|报名过|报名记录|资料|文档|章程|历史|统计)/;
const PLAN_ACTION = /(生成|策划|起草|拟定|新建|创建|发布|筹备|拟一?[个份场次]|写一?[个份]|做一?[个份]|出一?[个份]|办一?[个场次]|设计一?[个份]|组织一?[个场次]|举办一?[个场次])/;
const PLAN_OBJECT = /(活动|方案|策划|草稿|文案)/;
export function isActivityPlanRequest(text: string): boolean {
  const value = text.trim();
  if (!value || QUERY_INTENT.test(value)) return false;
  return PLAN_ACTION.test(value) && PLAN_OBJECT.test(value);
}
export function isReadOnlyBoundaryError(message: string): boolean {
  return /未先查询依据|超出只读工具范围/.test(message);
}
let version = 0, listVersion = 0;
function key() { return `campus-conversation-v2:${business.user?.id}`; }
function remember(id: string) { try { if (id) sessionStorage.setItem(key(), id); else sessionStorage.removeItem(key()); } catch { /* Durable history remains available. */ } }
watch([() => business.user?.id, () => business.user?.role], () => {
  ++version; ++listVersion; Object.assign(chatState, { conversationId: '', turns: [], sessions: [], busy: false, loading: false, error: '', sessionError: '' });
}, { flush: 'sync' });
export function newConversation() { ++version; chatState.conversationId = ''; chatState.turns = []; chatState.error = ''; chatState.busy = false; chatState.loading = false; remember(''); }
export async function loadSessions(restore = false) {
  if (!businessMode || !business.user) return;
  const owner = business.user.id, ticket = ++listVersion; chatState.sessionError = '';
  try {
    const rows = await request<{ id: string; createdAt: string }[]>('/ai/conversations');
    if (ticket !== listVersion || owner !== business.user?.id) return;
    chatState.sessions = rows;
    let saved = ''; try { saved = sessionStorage.getItem(key()) || ''; } catch { /* Optional local selection. */ }
    if (restore && !chatState.busy && rows.some(row => row.id === saved)) await loadHistory(saved);
  } catch (error) { if (ticket === listVersion && owner === business.user?.id) chatState.sessionError = errorMessage(error); }
}
export async function loadHistory(id: string) {
  if (!businessMode || !business.user || chatState.busy) return;
  const owner = business.user.id, ticket = ++version;
  chatState.loading = true; chatState.turns = []; chatState.error = ''; chatState.conversationId = '';
  try {
    const turns = await request<Turn[]>(`/ai/conversations/${id}`);
    if (ticket !== version || owner !== business.user?.id) return;
    chatState.turns = turns; chatState.conversationId = id; remember(id);
  } catch (error) { if (ticket === version && owner === business.user?.id) { chatState.error = `${errorMessage(error)}。可新建会话继续。`; remember(''); } }
  finally { if (ticket === version) chatState.loading = false; }
}
export async function sendQuestion(question: string, channel: 'chat' | 'assistant') {
  if (!businessMode || !business.user || chatState.busy || chatState.loading || !question.trim()) return false;
  const owner = business.user.id, ticket = ++version; chatState.busy = true; chatState.error = '';
  const text = question.trim();
  // 先把问题插进会话区，用户马上看到自己的提问，再等待模型
  const placeholder = { question: text, answer: '', references: [], mode: '', retrieval: '', createdAt: '', pending: true } as unknown as (typeof chatState.turns)[number];
  chatState.turns.push(placeholder);
  try {
    const reply = await request<Reply>(`/ai/${channel}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: text, conversationId: chatState.conversationId || null }) });
    if (ticket !== version || owner !== business.user?.id) { dropPlaceholder(placeholder); return false; }
    chatState.conversationId = reply.conversationId;
    const index = chatState.turns.indexOf(placeholder);
    if (index >= 0) chatState.turns[index] = { ...reply, question: text }; else chatState.turns.push({ ...reply, question: text });
    remember(reply.conversationId);
    await loadSessions(); return ticket === version && owner === business.user?.id;
  } catch (error) {
    if (ticket === version && owner === business.user?.id) {
      chatState.error = `${errorMessage(error)}。如响应丢失，可刷新历史核对，或新建会话重试。`;
      dropPlaceholder(placeholder);
    }
    return false;
  }
  finally { if (ticket === version) chatState.busy = false; }
}

/** 删除本人会话：先由服务端校验归属，成功后再清理本地列表与当前会话。 */
export async function deleteSession(id: string): Promise<boolean> {
  if (!businessMode || !business.user || chatState.busy || chatState.loading) return false;
  const owner = business.user.id, ticket = ++version;
  chatState.error = '';
  try {
    await request<void>(`/ai/conversations/${id}`, { method: 'DELETE' });
    if (ticket !== version || owner !== business.user?.id) return false;
    chatState.sessions = chatState.sessions.filter(row => row.id !== id);
    if (chatState.conversationId === id) newConversation();
    return true;
  } catch (error) {
    if (ticket === version && owner === business.user?.id) chatState.error = `删除会话失败：${errorMessage(error)}`;
    return false;
  }
}

/** 移除等待中的占位轮次；已被真实结果替换时什么也不做。 */
function dropPlaceholder(placeholder: unknown) {
  const index = chatState.turns.indexOf(placeholder as (typeof chatState.turns)[number]);
  if (index >= 0) chatState.turns.splice(index, 1);
}
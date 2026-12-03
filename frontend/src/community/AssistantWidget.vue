<!-- 全局悬浮助手：任何业务页面右下角唤起小窗，复用 chat.ts 的会话状态。
     样式写在组件内（scoped），不依赖外部样式表是否加载。 -->
<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { business, businessMode } from '../prototype/business';
import { chatState, sendQuestion } from './chat';
import CommunityIcon from './CommunityIcon.vue';

const route = useRoute();
const open = ref(false);
const question = ref('');
const list = ref<HTMLElement>();

// 只要有后端就出现（未登录时小窗提示登录）；助手页与登录页本身已有入口，不重复
const visible = computed(() =>
  businessMode &&
  route.path !== '/assistant' &&
  route.path !== '/login'
);

const busy = computed(() => chatState.busy || chatState.loading);

watch(() => chatState.turns.length, async () => {
  await nextTick();
  list.value?.scrollTo({ top: list.value.scrollHeight });
});

watch(() => route.path, () => { open.value = false; });

async function send() {
  const text = question.value.trim();
  if (!text || busy.value) return;
  question.value = '';
  await sendQuestion(text, 'assistant');
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false;
}
</script>

<template>
  <div v-if="visible" class="aw" @keydown="onKey">
    <section v-if="open" class="aw-panel" role="dialog" aria-label="社团助手小窗">
      <header class="aw-head">
        <span class="aw-mark"><CommunityIcon name="assistant" /></span>
        <div class="aw-title"><strong>社团助手</strong><small>问社团、查活动</small></div>
        <RouterLink to="/assistant" class="aw-icon-btn" aria-label="打开完整助手页"><CommunityIcon name="chevron" /></RouterLink>
        <button type="button" class="aw-icon-btn" aria-label="关闭助手小窗" @click="open = false"><CommunityIcon name="close" /></button>
      </header>

      <div ref="list" class="aw-body" aria-live="polite">
        <p v-if="!business.user" class="aw-hint">登录后可以在这里查社团、查活动，回答只基于实时数据和你可见的资料。</p>
        <p v-else-if="!chatState.turns.length" class="aw-hint">可以问「摄影社有什么招新条件」「本周有什么活动」。</p>
        <article v-for="(turn, index) in chatState.turns" :key="index" class="aw-turn">
          <p class="aw-q">{{ turn.question }}</p>
          <p class="aw-a">{{ turn.answer }}</p>
          <small v-if="turn.references?.length">引用 {{ turn.references.length }} 条资料</small>
        </article>
        <p v-if="chatState.busy" class="aw-status">正在查询…</p>
        <p v-if="chatState.error" class="aw-error" role="alert">{{ chatState.error }}</p>
      </div>

      <RouterLink v-if="!business.user" to="/login" class="aw-login">登录后开始对话</RouterLink>
      <form v-else class="aw-form" @submit.prevent="send">
        <label class="aw-sr" for="assistant-widget-input">输入问题</label>
        <input id="assistant-widget-input" v-model="question" type="text" maxlength="2000"
               placeholder="问点什么…" :disabled="busy" />
        <button type="submit" :disabled="busy || !question.trim()">发送</button>
      </form>
    </section>

    <button type="button" class="aw-fab" :aria-expanded="open" aria-label="打开社团助手" @click="open = !open">
      <CommunityIcon :name="open ? 'close' : 'assistant'" />
      <span>{{ open ? '收起' : '问助手' }}</span>
    </button>
  </div>
</template>

<style scoped>
.aw {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
}

.aw-fab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding: 0 18px 0 15px;
  border: 0;
  border-radius: 999px;
  background: linear-gradient(160deg, #6f77ff, #545ce0);
  color: #fff;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(84, 92, 224, 0.32), 0 2px 4px rgba(16, 24, 40, 0.08);
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.aw-fab:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 24px rgba(84, 92, 224, 0.38), 0 2px 6px rgba(16, 24, 40, 0.1);
}

.aw-fab :deep(.community-icon) { width: 20px; height: 20px; }

.aw-panel {
  display: flex;
  flex-direction: column;
  width: 360px;
  height: 520px;
  overflow: hidden;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 12px 32px rgba(16, 24, 40, 0.16), 0 2px 8px rgba(16, 24, 40, 0.08);
}

.aw-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 10px 12px 14px;
  border-bottom: 1px solid rgba(16, 24, 40, 0.07);
}

.aw-mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 10px;
  background: #eef0ff;
  color: #4b53c6;
}

.aw-mark :deep(.community-icon) { width: 17px; height: 17px; }
.aw-title { margin-right: auto; }
.aw-title strong { display: block; font-size: 13.5px; color: #1b241f; }
.aw-title small { display: block; font-size: 11px; color: #8a938d; }

.aw-icon-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #8a938d;
  cursor: pointer;
}

.aw-icon-btn:hover { background: #f1f3f7; color: #1b241f; }
.aw-icon-btn :deep(.community-icon) { width: 15px; height: 15px; }
.aw-icon-btn:first-of-type :deep(.community-icon) { transform: rotate(-90deg); }

.aw-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.aw-hint { margin: 0; font-size: 12.5px; line-height: 1.7; color: #8a938d; }
.aw-turn { display: flex; flex-direction: column; gap: 6px; }

.aw-q {
  margin: 0;
  align-self: flex-end;
  max-width: 88%;
  padding: 8px 12px;
  border-radius: 12px 12px 0 12px;
  background: #eef0ff;
  font-size: 13px;
  line-height: 1.6;
  color: #3b4394;
}

.aw-a {
  margin: 0;
  max-width: 92%;
  padding: 10px 12px;
  border-radius: 12px 12px 12px 0;
  background: #f5f6f9;
  font-size: 13px;
  line-height: 1.7;
  color: #1b241f;
  white-space: pre-wrap;
}

.aw-turn small { font-size: 11px; color: #8a938d; }
.aw-status { margin: 0; font-size: 12.5px; color: #8a938d; }
.aw-error { margin: 0; font-size: 12.5px; color: #c0392b; }

.aw-form {
  display: flex;
  gap: 8px;
  padding: 12px;
  border-top: 1px solid rgba(16, 24, 40, 0.07);
}

.aw-form input {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 12px;
  border: 1px solid rgba(16, 24, 40, 0.12);
  border-radius: 10px;
  font: inherit;
  font-size: 13px;
  color: #1b241f;
  background: #fff;
}

.aw-form input:focus {
  outline: none;
  border-color: #646cff;
  box-shadow: 0 0 0 3px rgba(100, 108, 255, 0.16);
}

.aw-form button {
  height: 38px;
  padding: 0 16px;
  border: 0;
  border-radius: 10px;
  background: #545ce0;
  color: #fff;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.aw-form button:disabled { opacity: 0.5; cursor: not-allowed; }

.aw-login {
  display: block;
  margin: 12px;
  padding: 11px 0;
  border-radius: 10px;
  background: #545ce0;
  color: #fff;
  font-size: 13px;
  text-align: center;
  text-decoration: none;
}

.aw-login:hover { background: #4951cc; }

.aw-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

@media (max-width: 760px) {
  .aw { right: 14px; bottom: 88px; }
  .aw-panel { width: min(92vw, 360px); height: min(64vh, 480px); }
  .aw-fab { height: 44px; padding: 0 16px 0 13px; font-size: 13px; }
}
</style>

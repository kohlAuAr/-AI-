<!-- 全局悬浮助手：任何业务页面右下角唤起小窗，复用 chat.ts 的会话状态。 -->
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

// 只要有后端就出现（未登录时小窗提示登录），助手页与登录页本身已有入口，不重复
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
  <div v-if="visible" class="assistant-widget" @keydown="onKey">
    <section v-if="open" class="assistant-widget-panel" role="dialog" aria-label="社团助手小窗">
      <header class="assistant-widget-head">
        <span class="assistant-widget-mark"><CommunityIcon name="assistant" /></span>
        <div>
          <strong>社团助手</strong>
          <small>问社团、查活动</small>
        </div>
        <RouterLink to="/assistant" class="assistant-widget-expand" aria-label="打开完整助手页"><CommunityIcon name="chevron" /></RouterLink>
        <button type="button" class="assistant-widget-close" aria-label="关闭助手小窗" @click="open = false">
          <CommunityIcon name="close" />
        </button>
      </header>

      <div ref="list" class="assistant-widget-body" aria-live="polite">
        <p v-if="!business.user" class="assistant-widget-hint">
          登录后可以在这里查社团、查活动，回答只基于实时数据和你可见的资料。
        </p>
        <p v-else-if="!chatState.turns.length" class="assistant-widget-hint">
          可以问「摄影社有什么招新条件」「本周有什么活动」。回答只基于社团、活动的实时数据和你有权查看的资料。
        </p>
        <template v-else>
          <article v-for="(turn, index) in chatState.turns" :key="index" class="assistant-widget-turn">
            <p class="assistant-widget-q">{{ turn.question }}</p>
            <p class="assistant-widget-a">{{ turn.answer }}</p>
            <small v-if="turn.references?.length">引用 {{ turn.references.length }} 条资料</small>
          </article>
        </template>
        <p v-if="chatState.busy" class="assistant-widget-status">正在查询…</p>
        <p v-if="chatState.error" class="assistant-widget-error" role="alert">{{ chatState.error }}</p>
      </div>

      <RouterLink v-if="!business.user" to="/login" class="assistant-widget-login">登录后开始对话</RouterLink>
      <form v-else class="assistant-widget-form" @submit.prevent="send">
        <label class="assistant-widget-sr" for="assistant-widget-input">输入问题</label>
        <input
          id="assistant-widget-input"
          v-model="question"
          type="text"
          maxlength="2000"
          placeholder="问点什么…"
          :disabled="busy"
        />
        <button type="submit" :disabled="busy || !question.trim()" aria-label="发送">发送</button>
      </form>
    </section>

    <button
      type="button"
      class="assistant-widget-fab"
      :aria-expanded="open"
      aria-label="打开社团助手"
      @click="open = !open"
    >
      <CommunityIcon :name="open ? 'close' : 'assistant'" />
    </button>
  </div>
</template>

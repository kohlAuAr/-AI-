import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {
    host: '127.0.0.1',
    port: 5178,
    strictPort: true,
    // 编辑器保存 .vue 时常见「写临时文件再改名」；Windows 上 chokidar 监听这些
    // 临时目录会抛 EBUSY，且是未处理事件，会直接把 dev server 打挂。
    watch: {
      ignored: [
        '**/node_modules/**',
        '**/dist/**',
        /\.tmp$/,
        /\.tmpdir[\\/]/,
      ],
    },
    proxy: {
      '/api': { target: 'http://127.0.0.1:8090', changeOrigin: true }
    }
  }
});

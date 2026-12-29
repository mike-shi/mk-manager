<script setup>
import { Tag as ATag } from 'ant-design-vue'
import AppIcon from '../components/AppIcon.vue'
// 数据来自 mock 层；别名 modules 保持模板变量名不变
import { MODULES as modules, PALETTE as palette } from '../mock'
</script>

<template>
  <div class="index-page">
    <section class="hero">
      <h1>HighLower <span class="accent">低空管理平台</span> · UI 设计图</h1>
      <div class="sub">
        基于 Cesium 三维引擎的低空经济管理平台。覆盖三维场景可视化、无人机/eVTOL 航迹管理、起降场与基础设施管理三大核心模块。
        采用 Dark Mode OLED + Real-Time Monitoring 风格，Fira Sans / Fira Code 字体体系，高密度大屏布局。
      </div>
      <div class="meta">
        <span><b>风格:</b> Dark Mode OLED + Real-Time Monitoring</span>
        <span><b>密度:</b> 9/10 (Dashboard)</span>
        <span><b>字体:</b> Fira Sans + Fira Code</span>
        <span><b>主色:</b> #FF8A1E / #22D3EE</span>
      </div>
    </section>

    <div class="container">
      <div class="section-title">核心模块设计图</div>

      <div class="cards">
        <router-link v-for="m in modules" :key="m.num" :to="m.to" class="card">
          <div class="card-preview">
            <div class="preview-grid"></div>
            <div class="preview-orbit"></div>
            <AppIcon :name="m.icon" :size="72" class="preview-icon" />
          </div>
          <div class="card-body">
            <div class="card-num">{{ m.num }}</div>
            <div class="card-title">{{ m.title }}</div>
            <div class="card-desc">{{ m.desc }}</div>
            <div class="card-features">
              <ATag v-for="f in m.features" :key="f" class="feature-tag">{{ f }}</ATag>
            </div>
          </div>
          <div class="card-footer">
            <span class="muted" style="font-size: 11px">查看设计图</span>
            <span class="go">进入 <AppIcon name="chevronRight" :size="13" /></span>
          </div>
        </router-link>
      </div>

      <div class="section-title" style="margin-top: 36px">设计系统摘要</div>
      <div class="info-block">
        <h3><AppIcon name="cube" :size="16" /> Design Tokens · MASTER.md</h3>
        <div class="info-grid">
          <div class="info-cell"><div class="ic-lbl">背景 / 前景</div><div class="ic-val">#050810 / #E6EDF5</div></div>
          <div class="info-cell"><div class="ic-lbl">品牌 / 强调</div><div class="ic-val">#FF8A1E / #22D3EE</div></div>
          <div class="info-cell"><div class="ic-lbl">布局尺寸</div><div class="ic-val">56 / 320 / 96 px</div></div>
          <div class="info-cell"><div class="ic-lbl">设计密度</div><div class="ic-val">9 / 10</div></div>
        </div>
        <div class="palette-row">
          <i v-for="c in palette" :key="c" :style="{ background: c }" :title="c"></i>
        </div>
        <div class="note">
          <b>说明：</b>所有设计图均为静态可视化原型，3D 视图区为占位（实际开发使用 Cesium 渲染）。
          浮动面板采用玻璃态叠加在 3D 之上，可折叠。建议在 1920×1080 及以上分辨率浏览器中查看。
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.index-page {
  position: absolute; inset: 0; overflow: auto;
  background: radial-gradient(ellipse at 30% 20%, rgba(34,211,238,0.06), transparent 50%), var(--bg-deep);
}
.hero {
  padding: 60px 48px 40px;
  background: radial-gradient(ellipse at 30% 20%, rgba(34,211,238,0.08), transparent 50%),
              radial-gradient(ellipse at 80% 60%, rgba(255,138,30,0.06), transparent 55%), var(--bg-deep);
  border-bottom: 1px solid var(--border);
}
.hero h1 { font-size: 32px; font-weight: 600; letter-spacing: 0.5px; }
.hero h1 .accent { color: var(--accent); }
.hero .sub { color: var(--fg-muted); font-size: 14px; margin-top: 8px; max-width: 640px; line-height: 1.6; }
.hero .meta { display: flex; gap: 20px; margin-top: 18px; font-family: var(--font-mono); font-size: 12px; color: var(--fg-subtle); flex-wrap: wrap; }
.hero .meta b { color: var(--fg-muted); font-weight: 500; }

.container { max-width: 1320px; margin: 0 auto; padding: 32px 48px 60px; }
.section-title {
  font-size: 12px; text-transform: uppercase; letter-spacing: 2px;
  color: var(--fg-subtle); margin-bottom: 16px;
  display: flex; align-items: center; gap: 10px;
}
.section-title::after { content: ''; flex: 1; height: 1px; background: var(--border); }

.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
.card {
  background: var(--panel-bg);
  -webkit-backdrop-filter: var(--panel-blur); backdrop-filter: var(--panel-blur);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-xl);
  overflow: hidden; text-decoration: none; color: var(--fg);
  transition: all 250ms cubic-bezier(0.16,1,0.3,1);
  display: flex; flex-direction: column;
}
.card:hover {
  transform: translateY(-4px);
  border-color: rgba(34,211,238,0.4);
  box-shadow: 0 16px 48px rgba(0,0,0,0.5), 0 0 24px rgba(34,211,238,0.1);
}
.card-preview {
  height: 200px; position: relative; overflow: hidden;
  background: radial-gradient(ellipse at 50% 60%, #0d1830, #060a14);
  border-bottom: 1px solid var(--border);
  display: flex; align-items: center; justify-content: center;
}
.preview-grid {
  position: absolute; inset: 0;
  background-image: linear-gradient(rgba(120,160,220,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(120,160,220,0.06) 1px, transparent 1px);
  background-size: 24px 24px;
  -webkit-mask-image: radial-gradient(ellipse at center, #000, transparent 75%);
  mask-image: radial-gradient(ellipse at center, #000, transparent 75%);
}
.preview-orbit {
  position: absolute; width: 150px; height: 90px;
  border: 1px solid rgba(34,211,238,0.2); border-radius: 50%;
  box-shadow: 0 0 0 30px rgba(34,211,238,0.03) inset;
}
.preview-icon { position: relative; color: rgba(34,211,238,0.55); filter: drop-shadow(0 0 12px rgba(34,211,238,0.4)); }
.card-body { padding: 20px; flex: 1; }
.card-num { font-family: var(--font-mono); font-size: 11px; color: var(--accent); letter-spacing: 2px; }
.card-title { font-size: 18px; font-weight: 600; margin-top: 6px; }
.card-desc { color: var(--fg-muted); font-size: 12px; line-height: 1.7; margin-top: 10px; }
.card-features { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.feature-tag { font-size: 10px !important; background: var(--bg-hover) !important; border-color: var(--border) !important; color: var(--fg-muted) !important; }
.card-footer {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 20px; border-top: 1px solid var(--border); font-size: 12px;
}
.card-footer .go { color: var(--accent); display: flex; align-items: center; gap: 6px; }
</style>

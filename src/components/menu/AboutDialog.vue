<script setup lang="ts">
import { Code2, ShieldAlert } from 'lucide-vue-next'
import CrayonDialog from '@/components/ui/CrayonDialog.vue'
import CrayonButton from '@/components/ui/CrayonButton.vue'

const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <CrayonDialog
    v-model:open="open"
    title="关于与版权声明"
    description="《多栋快飞！》BeagleFly · 非商业开源同人作品"
    size="sm"
  >
    <div class="space-y-3.5 text-sm leading-relaxed text-[var(--fg)]">
      <p class="text-[var(--fg-muted)]">
        单指按压水空双态离线 Web/PWA 街机游戏：潜入下层蓄满浮力，破水冲上云端扇动大垂耳，借势连潜冲向
        <span class="tabular-nums font-semibold text-[var(--fg)]">10,000m</span>
        终点台。当前处于 M0 局外视觉与素材管线基建阶段。
      </p>

      <section class="crayon-card-soft p-3.5 space-y-1.5">
        <h3 class="flex items-center gap-1.5 text-sm font-bold text-[var(--fg)]">
          <Code2 class="w-4 h-4 text-[var(--secondary)] shrink-0" aria-hidden="true" />
          原创源代码协议（MIT License）
        </h3>
        <p class="text-xs sm:text-sm text-[var(--fg-muted)]">
          物理引擎、关卡生成器、状态管理、Web Audio 实时滤波合成器与 PWA 界面框架代码采用 MIT License 开源。
        </p>
      </section>

      <section class="crayon-card-soft p-3.5 space-y-1.5">
        <h3 class="flex items-center gap-1.5 text-sm font-bold text-[var(--fg)]">
          <ShieldAlert class="w-4 h-4 text-[var(--primary)] shrink-0" aria-hidden="true" />
          官方 IP 美术资产非商用声明
        </h3>
        <p class="text-xs sm:text-sm text-[var(--fg-muted)]">
          游戏内涉及的《暹罗厘普》（LIPU FRIENDS，“四荤一素”家族：比格多栋、暹罗猫厘普、粉兔秀珍、胡萝卜张田中、鹈鹕小河）角色形象及官方原图素材，其著作权与商标权均归原版权方所有，不在 MIT License 授权范围内。
        </p>
        <p class="text-xs sm:text-sm text-[var(--fg-muted)]">
          本项目仅作非商业粉丝向同人创作与工程技术交流，不含任何付费、广告或盈利行为，严禁将相关 IP 素材用于商业用途。
        </p>
      </section>
    </div>

    <template #footer>
      <CrayonButton variant="primary" size="sm" @click="open = false">
        关闭
      </CrayonButton>
    </template>
  </CrayonDialog>
</template>

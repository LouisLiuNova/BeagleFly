import type { WorldConfig } from '@/engine/types'

/**
 * M1 首批 3 个示范世界配置（M2/M3 将在同一契约下线性扩展至 20 个世界）
 */
export const DEMO_WORLDS: WorldConfig[] = [
  {
    id: 'W01',
    name: '夏日撒欢海滩',
    subtitle: '奶油晴空 · 薄荷清凉海浪',
    tier: 'beagle',
    themeKind: 'beach',
    palette: {
      skyTop: '#EBF4F2',
      skyBottom: '#FBF4E4',
      waveBack: '#CBE6DE',
      waveFront: '#9FD4C7',
      waterDeep: '#4B8E89',
      ink: '#362820',
      accent: '#F0C65A',
      bubbleColor: '#FFFDF8',
    },
    primaryMechanic: 'bounce_pad',
    mechanicLabel: '泳圈弹性跳台',
    obstacleAirSprite: 'item-official-butterfly',
    obstacleWaterSprite: 'item-slipper-duodong',
    obstacleSurfaceSprite: 'item-warning-sign',
    coinMultiplier: 1.0,
    physicsScale: {
      gravity: 1,
      buoyancy: 1,
      speed: 1,
    },
  },
  {
    id: 'W02',
    name: '拆家大魔王客厅',
    subtitle: '靠垫飞舞 · 蓬松棉花海',
    tier: 'beagle',
    themeKind: 'living_room',
    palette: {
      skyTop: '#F5EFE4',
      skyBottom: '#FBEBD8',
      waveBack: '#E8DFD2',
      waveFront: '#FFF8EE',
      waterDeep: '#C9B8A3',
      ink: '#3A2A20',
      accent: '#E89B6C',
      bubbleColor: '#FFFFFF',
    },
    primaryMechanic: 'bounce_pad',
    mechanicLabel: '弹簧沙发垫蹦床',
    obstacleAirSprite: 'item-cup-duodong',
    obstacleWaterSprite: 'item-slipper-duodong',
    obstacleSurfaceSprite: 'item-elizabeth-cone',
    coinMultiplier: 1.0,
    physicsScale: {
      gravity: 1,
      buoyancy: 1.05,
      speed: 1,
    },
  },
  {
    id: 'W03',
    name: '洗澡日泡泡大逃亡',
    subtitle: '香波蒸汽 · 绵密泡泡海',
    tier: 'beagle',
    themeKind: 'bathroom',
    palette: {
      skyTop: '#E8F2F8',
      skyBottom: '#F4F9FC',
      waveBack: '#D8EDF7',
      waveFront: '#BCE0F2',
      waterDeep: '#5C98B8',
      ink: '#29323D',
      accent: '#F5D47A',
      bubbleColor: '#FFFFFF',
    },
    primaryMechanic: 'speed_boost',
    mechanicLabel: '滑溜肥皂加速板',
    obstacleAirSprite: 'item-elizabeth-cone',
    obstacleWaterSprite: 'item-bath-loofah',
    obstacleSurfaceSprite: 'item-warning-sign',
    coinMultiplier: 1.0,
    physicsScale: {
      gravity: 1,
      buoyancy: 1.04,
      speed: 1.04,
    },
  },
]

export function getDemoWorldById(id: string): WorldConfig {
  return DEMO_WORLDS.find((w) => w.id === id) ?? DEMO_WORLDS[0]!
}

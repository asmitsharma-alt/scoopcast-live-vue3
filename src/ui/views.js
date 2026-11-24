import { shallowRef } from 'vue'

export const playerLobby = shallowRef()
export const howToAnswer = shallowRef()
export const gameplay = shallowRef()
export const winner = shallowRef()

export async function loadGameScreens() {
  await Promise.all([
    import('./PlayerLobbyScreen.vue').then(module => { playerLobby.value = module.default }),
    import('./HowToAnswerScreen.vue').then(module => { howToAnswer.value = module.default }),
    import('./GameScreen.vue').then(module => { gameplay.value = module.default }),
    import('./WinnerScreen.vue').then(module => { winner.value = module.default }),
  ])
}


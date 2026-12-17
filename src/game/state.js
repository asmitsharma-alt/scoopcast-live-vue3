import { shallowReactive } from 'vue'
import { sections } from './catalog.js'

export const GS = shallowReactive({
      PHASES: { IDLE: 'IDLE', ROUND_ACTIVE: 'ROUND_ACTIVE', JUDGE_PHASE: 'JUDGE_PHASE', ANSWER_REVEAL: 'ANSWER_REVEAL', SCORING_PHASE: 'SCORING_PHASE', ROUND_TRANSITION: 'ROUND_TRANSITION', WINNER_SCREEN: 'WINNER_SCREEN' },
      currentPhase: 'IDLE',
      sections,
      players: [
        { name: 'AMAN', score: 0, avatar: 'aman', avatarImg: 'avvtar/aman-hero.svg' },
        { name: 'AZIZ', score: 0, avatar: 'aziz', avatarImg: 'avvtar/aziz-hero.svg' },
        { name: 'VISH', score: 0, avatar: 'vish', avatarImg: 'avvtar/vish-hero.svg' },
        { name: 'AMISH', score: 0, avatar: 'amish', avatarImg: 'avvtar/amish-hero.svg' }
      ],
      judge: { totalRounds: 0, totalPlayers: 0, roundsPerJudge: 1, globalRoundIndex: 0, currentJudge: null, currentJudgeIndex: -1, currentJudgeRoundsServed: 0, usedJudges: [], cycleCount: 0, judgeAnswered: false, judgeRewardGiven: false },
      scoring: { locked: false, completed: false },
      roundSkipped: false,
      
      currentSection: 0, currentSectionRound: 0,
      settings: {
        timerDuration: 15, judgePhaseDuration: 5, answerRevealDuration: 2, pointsPerAnswer: 10, judgePoints: 20, creatorMessage: 'tanmay, Tanuj, Darshan, Akash, Anmol (timestamp guy) and members of smoc(whatsapp group)',

      },
      activeTimerId: null, timeRemaining: 0, nextSectionId: 4,
      imageCache: new Map(),
      currentFrameLoader: null,
      framesLoaded: false
    })

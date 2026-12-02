import { createContext, useContext } from 'react';

export type ClubThemeId =
  | 'obsidian'
  | 'parchment'
  | 'emerald'
  | 'sovereign'
  | 'strategist'
  | 'atelier';

export interface ClubThemeTokens {
  id: ClubThemeId;
  name: string;
  tagline: string;
  isLight: boolean;
  swatches: [string, string, string];
  metaThemeColor: string;
  bodyBgHex: string;
  bodyInkHex: string;
  particleRgb: [number, number, number];
  particleCoreRgba: string;
  // Shell & Header
  shellClass: string;
  headerClass: string;
  brandClass: string;
  navActiveClass: string;
  navInactiveClass: string;
  navUnderlineClass: string;
  headerHairlineClass: string;
  soundBtnOffClass: string;
  soundBtnOnClass: string;
  userChipClass: string;
  logoutBtnClass: string;
  loginBtnClass: string;
  popoverClass: string;
  mobileDrawerClass: string;
  mobileBarClass: string;
  // Introduction & Shared Surfaces
  heroBackdropStyle: string;
  sectionDividerClass: string;
  surfacePrimaryClass: string;
  surfaceMutedClass: string;
  cardClass: string;
  cardAltClass: string;
  headingClass: string;
  bodyTextClass: string;
  mutedTextClass: string;
  accentTextClass: string;
  accentBorderClass: string;
  primaryCtaClass: string;
  secondaryCtaClass: string;
  footerClass: string;
  newsStripClass: string;
  arenaFrameClass: string;
}

export const CLUB_THEMES: Record<ClubThemeId, ClubThemeTokens> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Gold',
    tagline: 'Signature midnight arena & imperial gold',
    isLight: false,
    swatches: ['#08080a', '#d4af37', '#E63946'],
    metaThemeColor: '#08080a',
    bodyBgHex: '#08080a',
    bodyInkHex: '#f5f2eb',
    particleRgb: [212, 175, 55],
    particleCoreRgba: 'rgba(255, 240, 185, 0.92)',
    shellClass: 'min-h-screen bg-[#08080a] text-[#f5f2eb] transition-colors duration-300',
    headerClass: 'sticky top-0 z-40 border-b border-[#FCA5A5]/20 bg-[#100B10]/95 backdrop-blur-md transition-colors duration-300',
    brandClass: 'text-[#E63946] hover:text-[#FCA5A5]',
    navActiveClass: 'text-white',
    navInactiveClass: 'text-[#D4D4D8]/75 hover:text-white',
    navUnderlineClass:
      'bg-gradient-to-r from-[#E63946] via-[#FCA5A5] to-[#E63946] shadow-[0_0_10px_rgba(230,57,70,0.65)]',
    headerHairlineClass:
      'bg-gradient-to-r from-[#E63946] via-[#f5dc82] to-[#d4af37]',
    soundBtnOffClass: 'border-[#FCA5A5]/20 bg-[#21131C]/80 text-[#D4D4D8]',
    soundBtnOnClass:
      'border-[#E63946]/65 bg-[#21131C] text-[#FCA5A5] shadow-[0_0_16px_rgba(230,57,70,0.24)]',
    userChipClass: 'border-[#FCA5A5]/25 bg-[#21131C] text-[#D4D4D8]',
    logoutBtnClass:
      'border-[#E63946]/45 bg-[#21131C] text-[#FCA5A5] hover:border-[#FCA5A5] hover:text-white',
    loginBtnClass:
      'bg-gradient-to-r from-[#E63946] to-[#be123c] text-white shadow-[0_4px_18px_rgba(230,57,70,0.38)] hover:from-[#f04754] hover:to-[#E63946]',
    popoverClass:
      'border border-[#FCA5A5]/25 bg-[#100B10]/98 text-[#f5f2eb] shadow-[0_24px_60px_rgba(0,0,0,0.8)]',
    mobileDrawerClass: 'border-t border-[#FCA5A5]/15 bg-[#100B10]',
    mobileBarClass:
      'border-t border-[#FCA5A5]/20 bg-[#100B10]/95 text-[#D4D4D8]',
    heroBackdropStyle:
      'bg-[radial-gradient(ellipse_70%_55%_at_50%_40%,rgba(212,175,55,0.12),transparent_70%)]',
    sectionDividerClass: 'border-[#d4af37]/15',
    surfacePrimaryClass: 'bg-[#08080a] text-[#f5f2eb]',
    surfaceMutedClass: 'bg-[#0b0a08] text-[#f5f2eb]',
    cardClass: 'border-[#d4af37]/25 bg-[#11100d]/95 text-[#f5f2eb]',
    cardAltClass: 'border-white/10 bg-[#12110e]',
    headingClass: 'text-[#f8f5ee]',
    bodyTextClass: 'text-[#d6d0c4]',
    mutedTextClass: 'text-[#beb6a4]',
    accentTextClass: 'text-[#d4af37]',
    accentBorderClass: 'border-[#d4af37]/35',
    primaryCtaClass:
      'bg-gradient-to-r from-[#c79a26] via-[#f0cb65] to-[#d4af37] text-[#08080a] shadow-[0_12px_32px_rgba(212,175,55,0.28)] hover:shadow-[0_16px_40px_rgba(212,175,55,0.4)]',
    secondaryCtaClass:
      'border-[#d4af37]/35 bg-[#12110e]/80 text-[#f5dc82] hover:border-[#d4af37] hover:bg-[#1b1810]',
    footerClass: 'border-t border-[#d4af37]/15 bg-[#060607] text-[#b8b0a0]',
    newsStripClass:
      'border-b border-[#d4af37]/30 bg-gradient-to-r from-[#1a0d12] via-[#13100b] to-[#1a0d12] text-[#f5f2eb]',
    arenaFrameClass: '',
  },
  parchment: {
    id: 'parchment',
    name: 'Royal Parchment',
    tagline: 'Sunlit Oxford vellum, espresso ink & burgundy',
    isLight: true,
    swatches: ['#f4ecdc', '#9a6b16', '#9f1d2c'],
    metaThemeColor: '#f4ecdc',
    bodyBgHex: '#f4ecdc',
    bodyInkHex: '#1f1810',
    particleRgb: [154, 107, 22],
    particleCoreRgba: 'rgba(159, 29, 44, 0.72)',
    shellClass: 'min-h-screen bg-[#f4ecdc] text-[#1f1810] transition-colors duration-300',
    headerClass: 'sticky top-0 z-40 border-b border-[#9a6b16]/25 bg-[#fbf6ea]/95 backdrop-blur-md shadow-xs transition-colors duration-300',
    brandClass: 'text-[#9f1d2c] hover:text-[#7a1420]',
    navActiveClass: 'text-[#1f1810] font-bold',
    navInactiveClass: 'text-[#5b4d3c] hover:text-[#1f1810]',
    navUnderlineClass:
      'bg-gradient-to-r from-[#9f1d2c] via-[#b8861b] to-[#9f1d2c] shadow-[0_2px_10px_rgba(159,29,44,0.28)]',
    headerHairlineClass:
      'bg-gradient-to-r from-[#9f1d2c] via-[#c6932b] to-[#9a6b16]',
    soundBtnOffClass: 'border-[#9a6b16]/30 bg-[#f2e8d4] text-[#433728]',
    soundBtnOnClass:
      'border-[#9f1d2c]/55 bg-[#f9efe0] text-[#8a1825] shadow-xs',
    userChipClass: 'border-[#9a6b16]/30 bg-[#efe4ce] text-[#2c2216]',
    logoutBtnClass:
      'border-[#9f1d2c]/45 bg-[#f9eaec] text-[#8a1825] hover:bg-[#9f1d2c] hover:text-white',
    loginBtnClass:
      'bg-gradient-to-r from-[#9f1d2c] to-[#7a1420] text-[#fff9f0] shadow-[0_4px_16px_rgba(159,29,44,0.28)] hover:from-[#b42435] hover:to-[#9f1d2c]',
    popoverClass:
      'border border-[#9a6b16]/30 bg-[#fcf8ef] text-[#1f1810] shadow-[0_20px_50px_rgba(45,32,12,0.2)]',
    mobileDrawerClass: 'border-t border-[#9a6b16]/20 bg-[#fbf6ea]',
    mobileBarClass:
      'border-t border-[#9a6b16]/25 bg-[#fbf6ea]/95 text-[#4a3e30]',
    heroBackdropStyle:
      'bg-[radial-gradient(ellipse_75%_60%_at_50%_40%,rgba(154,107,22,0.16),transparent_72%)]',
    sectionDividerClass: 'border-[#9a6b16]/20',
    surfacePrimaryClass: 'bg-[#f4ecdc] text-[#1f1810]',
    surfaceMutedClass: 'bg-[#ece1cb] text-[#1f1810]',
    cardClass:
      'border-[#9a6b16]/28 bg-[#fcf8ef] text-[#1f1810] shadow-[0_12px_34px_rgba(68,48,18,0.08)]',
    cardAltClass: 'border-[#9a6b16]/20 bg-[#f2e7d2] text-[#1f1810]',
    headingClass: 'text-[#1b140d]',
    bodyTextClass: 'text-[#3d3124]',
    mutedTextClass: 'text-[#655645]',
    accentTextClass: 'text-[#92620f]',
    accentBorderClass: 'border-[#9a6b16]/35',
    primaryCtaClass:
      'bg-gradient-to-r from-[#9f1d2c] via-[#b82738] to-[#8a1825] text-[#fffaf2] shadow-[0_10px_28px_rgba(159,29,44,0.26)] hover:shadow-[0_14px_34px_rgba(159,29,44,0.36)]',
    secondaryCtaClass:
      'border-[#9a6b16]/45 bg-[#faf4e6] text-[#7c510a] hover:border-[#9a6b16] hover:bg-[#f2e6cf]',
    footerClass: 'border-t border-[#9a6b16]/25 bg-[#e9ddc5] text-[#4a3d2e]',
    newsStripClass:
      'border-b border-[#9a6b16]/30 bg-gradient-to-r from-[#efe3cb] via-[#f7eedc] to-[#efe3cb] text-[#241b11]',
    arenaFrameClass:
      'mx-auto max-w-[1440px] sm:p-5 [&>*]:rounded-3xl [&>*]:border [&>*]:border-[#9a6b16]/40 [&>*]:shadow-[0_24px_70px_rgba(52,36,14,0.24)] [&>*]:overflow-hidden',
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Library',
    tagline: 'Oxford velvet emerald, antique brass & jade',
    isLight: false,
    swatches: ['#051611', '#34d399', '#e2be69'],
    metaThemeColor: '#051611',
    bodyBgHex: '#051611',
    bodyInkHex: '#eef6f1',
    particleRgb: [62, 207, 142],
    particleCoreRgba: 'rgba(226, 190, 105, 0.92)',
    shellClass: 'min-h-screen bg-[#051611] text-[#eef6f1] transition-colors duration-300',
    headerClass: 'sticky top-0 z-40 border-b border-[#34d399]/22 bg-[#061c15]/95 backdrop-blur-md transition-colors duration-300',
    brandClass: 'text-[#e2be69] hover:text-[#6ee7b7]',
    navActiveClass: 'text-[#ffffff]',
    navInactiveClass: 'text-[#a7d7c5]/80 hover:text-white',
    navUnderlineClass:
      'bg-gradient-to-r from-[#10b981] via-[#e2be69] to-[#34d399] shadow-[0_0_12px_rgba(52,211,153,0.65)]',
    headerHairlineClass:
      'bg-gradient-to-r from-[#10b981] via-[#e2be69] to-[#34d399]',
    soundBtnOffClass: 'border-[#34d399]/25 bg-[#09241b] text-[#bfe8d7]',
    soundBtnOnClass:
      'border-[#34d399]/60 bg-[#0b2b20] text-[#6ee7b7] shadow-[0_0_16px_rgba(52,211,153,0.22)]',
    userChipClass: 'border-[#e2be69]/30 bg-[#09241b] text-[#d6efe4]',
    logoutBtnClass:
      'border-[#34d399]/40 bg-[#09241b] text-[#a7f3d0] hover:border-[#6ee7b7] hover:text-white',
    loginBtnClass:
      'bg-gradient-to-r from-[#10b981] to-[#059669] text-[#03140e] font-bold shadow-[0_4px_18px_rgba(16,185,129,0.35)] hover:from-[#34d399] hover:to-[#10b981]',
    popoverClass:
      'border border-[#34d399]/30 bg-[#071f17]/98 text-[#eef6f1] shadow-[0_24px_60px_rgba(0,0,0,0.82)]',
    mobileDrawerClass: 'border-t border-[#34d399]/20 bg-[#061c15]',
    mobileBarClass:
      'border-t border-[#34d399]/22 bg-[#061c15]/95 text-[#bfe8d7]',
    heroBackdropStyle:
      'bg-[radial-gradient(ellipse_70%_55%_at_50%_40%,rgba(52,211,153,0.14),transparent_70%)]',
    sectionDividerClass: 'border-[#34d399]/18',
    surfacePrimaryClass: 'bg-[#051611] text-[#eef6f1]',
    surfaceMutedClass: 'bg-[#071e17] text-[#eef6f1]',
    cardClass: 'border-[#34d399]/25 bg-[#09221a]/95 text-[#eef6f1]',
    cardAltClass: 'border-[#e2be69]/20 bg-[#0a261d]',
    headingClass: 'text-[#f2faf5]',
    bodyTextClass: 'text-[#c9e3d7]',
    mutedTextClass: 'text-[#97bfb0]',
    accentTextClass: 'text-[#e2be69]',
    accentBorderClass: 'border-[#34d399]/35',
    primaryCtaClass:
      'bg-gradient-to-r from-[#d4af37] via-[#f0d386] to-[#34d399] text-[#04140e] shadow-[0_12px_32px_rgba(52,211,153,0.24)] hover:shadow-[0_16px_40px_rgba(52,211,153,0.36)]',
    secondaryCtaClass:
      'border-[#34d399]/40 bg-[#082219]/90 text-[#a7f3d0] hover:border-[#6ee7b7] hover:bg-[#0d3024]',
    footerClass: 'border-t border-[#34d399]/18 bg-[#04110d] text-[#97bfb0]',
    newsStripClass:
      'border-b border-[#34d399]/30 bg-gradient-to-r from-[#072018] via-[#0c261c] to-[#072018] text-[#eef6f1]',
    arenaFrameClass:
      'mx-auto max-w-[1440px] sm:p-5 [&>*]:rounded-3xl [&>*]:border [&>*]:border-[#34d399]/30 [&>*]:shadow-[0_24px_70px_rgba(2,20,14,0.65)] [&>*]:overflow-hidden',
  },
  sovereign: {
    id: 'sovereign',
    name: 'Sovereign Power',
    tagline: '48 Laws: deep royal blue, crimson velvet & gold',
    isLight: false,
    swatches: ['#060d20', '#dc2626', '#d4af37'],
    metaThemeColor: '#060d20',
    bodyBgHex: '#060d20',
    bodyInkHex: '#f7f1e3',
    particleRgb: [220, 38, 38],
    particleCoreRgba: 'rgba(248, 230, 160, 0.94)',
    shellClass:
      'min-h-screen bg-gradient-to-b from-[#060d20] via-[#09132e] to-[#120714] text-[#f7f1e3] transition-colors duration-300',
    headerClass:
      'sticky top-0 z-40 border-b border-[#dc2626]/30 bg-[#081128]/95 backdrop-blur-md shadow-[0_8px_28px_rgba(6,13,32,0.8)] transition-colors duration-300',
    brandClass: 'text-[#d4af37] hover:text-[#fca5a5]',
    navActiveClass: 'text-[#fbe393]',
    navInactiveClass: 'text-[#cbd5e1]/80 hover:text-white',
    navUnderlineClass:
      'bg-gradient-to-r from-[#dc2626] via-[#f8e6a0] to-[#d4af37] shadow-[0_0_12px_rgba(220,38,38,0.75)]',
    headerHairlineClass:
      'bg-gradient-to-r from-[#dc2626] via-[#f8e6a0] to-[#1d4ed8]',
    soundBtnOffClass: 'border-[#d4af37]/30 bg-[#0e1b3d]/85 text-[#e2e8f0]',
    soundBtnOnClass:
      'border-[#dc2626]/70 bg-[#2a0c18] text-[#fbe393] shadow-[0_0_18px_rgba(220,38,38,0.28)]',
    userChipClass: 'border-[#d4af37]/35 bg-[#0c1736] text-[#f3e8d2]',
    logoutBtnClass:
      'border-[#dc2626]/50 bg-[#260b16] text-[#fca5a5] hover:border-[#f8e6a0] hover:text-white',
    loginBtnClass:
      'bg-gradient-to-r from-[#b91c1c] via-[#dc2626] to-[#d4af37] text-white font-bold shadow-[0_4px_20px_rgba(185,28,28,0.42)] hover:brightness-110',
    popoverClass:
      'border border-[#d4af37]/35 bg-[#08122b]/98 text-[#f7f1e3] shadow-[0_24px_60px_rgba(0,0,0,0.85)]',
    mobileDrawerClass: 'border-t border-[#dc2626]/25 bg-[#081128]',
    mobileBarClass:
      'border-t border-[#d4af37]/25 bg-[#081128]/95 text-[#e2e8f0]',
    heroBackdropStyle:
      'bg-[radial-gradient(ellipse_75%_60%_at_50%_38%,rgba(185,28,28,0.22),rgba(29,78,216,0.14)_50%,transparent_75%)]',
    sectionDividerClass: 'border-[#d4af37]/25',
    surfacePrimaryClass: 'bg-[#060d20] text-[#f7f1e3]',
    surfaceMutedClass: 'bg-[#0b1533] text-[#f7f1e3]',
    cardClass:
      'border-[#d4af37]/30 bg-gradient-to-br from-[#0b1635]/95 via-[#101630]/95 to-[#220a14]/95 text-[#f7f1e3] shadow-[0_14px_38px_rgba(3,7,22,0.6)]',
    cardAltClass: 'border-[#dc2626]/25 bg-[#0d193a]',
    headingClass: 'text-[#fbe393]',
    bodyTextClass: 'text-[#e2dccf]',
    mutedTextClass: 'text-[#a5b4cf]',
    accentTextClass: 'text-[#d4af37]',
    accentBorderClass: 'border-[#dc2626]/45',
    primaryCtaClass:
      'bg-gradient-to-r from-[#b91c1c] via-[#d4af37] to-[#1e3a8a] text-white font-bold shadow-[0_12px_32px_rgba(185,28,28,0.34)] hover:shadow-[0_16px_40px_rgba(212,175,55,0.42)]',
    secondaryCtaClass:
      'border-[#d4af37]/45 bg-[#0b1738]/90 text-[#fbe393] hover:border-[#dc2626] hover:bg-[#230b16]',
    footerClass: 'border-t border-[#dc2626]/25 bg-[#050a1a] text-[#a5b4cf]',
    newsStripClass:
      'border-b border-[#d4af37]/35 bg-gradient-to-r from-[#240914] via-[#0b1838] to-[#240914] text-[#f7f1e3]',
    arenaFrameClass:
      'mx-auto max-w-[1440px] sm:p-5 [&>*]:rounded-3xl [&>*]:border [&>*]:border-[#d4af37]/35 [&>*]:shadow-[0_24px_70px_rgba(5,10,28,0.75)] [&>*]:overflow-hidden',
  },
  strategist: {
    id: 'strategist',
    name: 'Iron Tactician',
    tagline: 'Matte war-room iron, scarlet crimson & bone parchment',
    isLight: false,
    swatches: ['#141110', '#c81e1e', '#e8dcc2'],
    metaThemeColor: '#141110',
    bodyBgHex: '#141110',
    bodyInkHex: '#f1e9d8',
    particleRgb: [200, 30, 30],
    particleCoreRgba: 'rgba(241, 233, 216, 0.9)',
    shellClass:
      'min-h-screen bg-gradient-to-b from-[#141110] via-[#191312] to-[#210d0e] text-[#f1e9d8] transition-colors duration-300',
    headerClass:
      'sticky top-0 z-40 border-b border-[#c81e1e]/35 bg-[#120e0e]/95 backdrop-blur-md shadow-[0_8px_28px_rgba(10,6,6,0.85)] transition-colors duration-300',
    brandClass: 'text-[#e8dcc2] hover:text-[#f87171]',
    navActiveClass: 'text-[#f4e6c8]',
    navInactiveClass: 'text-[#c9beab]/80 hover:text-[#f1e9d8]',
    navUnderlineClass:
      'bg-gradient-to-r from-[#b91c1c] via-[#e8dcc2] to-[#c99c45] shadow-[0_0_12px_rgba(200,30,30,0.72)]',
    headerHairlineClass:
      'bg-gradient-to-r from-[#b91c1c] via-[#e8dcc2] to-[#c99c45]',
    soundBtnOffClass: 'border-[#e8dcc2]/25 bg-[#1f1716]/90 text-[#e8dcc2]',
    soundBtnOnClass:
      'border-[#c81e1e]/75 bg-[#330d10] text-[#f4e6c8] shadow-[0_0_18px_rgba(200,30,30,0.28)]',
    userChipClass: 'border-[#c99c45]/35 bg-[#1c1514] text-[#f1e9d8]',
    logoutBtnClass:
      'border-[#c81e1e]/55 bg-[#2c0b0e] text-[#fca5a5] hover:border-[#e8dcc2] hover:text-white',
    loginBtnClass:
      'bg-gradient-to-r from-[#991b1b] via-[#c81e1e] to-[#7f1d1d] text-[#faf3e3] font-bold shadow-[0_4px_20px_rgba(185,28,28,0.42)] hover:brightness-110',
    popoverClass:
      'border border-[#e8dcc2]/30 bg-[#171211]/98 text-[#f1e9d8] shadow-[0_24px_60px_rgba(0,0,0,0.88)]',
    mobileDrawerClass: 'border-t border-[#c81e1e]/30 bg-[#141110]',
    mobileBarClass:
      'border-t border-[#e8dcc2]/20 bg-[#141110]/95 text-[#d8cdba]',
    heroBackdropStyle:
      'bg-[radial-gradient(ellipse_75%_60%_at_50%_38%,rgba(185,28,28,0.24),rgba(201,156,69,0.1)_55%,transparent_76%)]',
    sectionDividerClass: 'border-[#e8dcc2]/20',
    surfacePrimaryClass: 'bg-[#141110] text-[#f1e9d8]',
    surfaceMutedClass: 'bg-[#1b1514] text-[#f1e9d8]',
    cardClass:
      'border-[#e8dcc2]/25 bg-gradient-to-br from-[#1b1614]/95 via-[#181312]/95 to-[#290c0e]/95 text-[#f1e9d8] shadow-[0_14px_38px_rgba(8,5,5,0.68)]',
    cardAltClass: 'border-[#c81e1e]/28 bg-[#201716]',
    headingClass: 'text-[#f4e6c8]',
    bodyTextClass: 'text-[#ded5c2]',
    mutedTextClass: 'text-[#b5aa97]',
    accentTextClass: 'text-[#c99c45]',
    accentBorderClass: 'border-[#c81e1e]/45',
    primaryCtaClass:
      'bg-gradient-to-r from-[#991b1b] via-[#c81e1e] to-[#c99c45] text-[#faf3e3] font-bold shadow-[0_12px_32px_rgba(185,28,28,0.36)] hover:shadow-[0_16px_40px_rgba(200,30,30,0.45)]',
    secondaryCtaClass:
      'border-[#e8dcc2]/40 bg-[#1e1716]/90 text-[#f4e6c8] hover:border-[#c81e1e] hover:bg-[#2c0d10]',
    footerClass: 'border-t border-[#c81e1e]/28 bg-[#0f0c0b] text-[#b5aa97]',
    newsStripClass:
      'border-b border-[#c99c45]/30 bg-gradient-to-r from-[#2c0b0e] via-[#1c1615] to-[#2c0b0e] text-[#f1e9d8]',
    arenaFrameClass:
      'mx-auto max-w-[1440px] sm:p-5 [&>*]:rounded-3xl [&>*]:border [&>*]:border-[#e8dcc2]/30 [&>*]:shadow-[0_24px_70px_rgba(12,6,6,0.78)] [&>*]:overflow-hidden',
  },
  atelier: {
    id: 'atelier',
    name: 'Bronze Atelier',
    tagline: 'Burnished copper-bronze, dark walnut & Renaissance ivory',
    isLight: false,
    swatches: ['#140f0a', '#d97706', '#f3e5cc'],
    metaThemeColor: '#140f0a',
    bodyBgHex: '#140f0a',
    bodyInkHex: '#f4ead8',
    particleRgb: [217, 119, 6],
    particleCoreRgba: 'rgba(246, 213, 148, 0.92)',
    shellClass:
      'min-h-screen bg-gradient-to-b from-[#140f0a] via-[#1d140c] to-[#0f1c20] text-[#f4ead8] transition-colors duration-300',
    headerClass:
      'sticky top-0 z-40 border-b border-[#d97706]/32 bg-[#130e09]/95 backdrop-blur-md shadow-[0_8px_28px_rgba(10,7,4,0.84)] transition-colors duration-300',
    brandClass: 'text-[#e59a3c] hover:text-[#f6d594]',
    navActiveClass: 'text-[#f6d594]',
    navInactiveClass: 'text-[#cdbda6]/80 hover:text-[#f4ead8]',
    navUnderlineClass:
      'bg-gradient-to-r from-[#b45309] via-[#f6d594] to-[#0f766e] shadow-[0_0_12px_rgba(217,119,6,0.7)]',
    headerHairlineClass:
      'bg-gradient-to-r from-[#92400e] via-[#f6d594] to-[#115e59]',
    soundBtnOffClass: 'border-[#d97706]/30 bg-[#22180f]/90 text-[#f3e5cc]',
    soundBtnOnClass:
      'border-[#d97706]/75 bg-[#33200c] text-[#f6d594] shadow-[0_0_18px_rgba(217,119,6,0.28)]',
    userChipClass: 'border-[#d97706]/35 bg-[#20160d] text-[#f4ead8]',
    logoutBtnClass:
      'border-[#b45309]/55 bg-[#2b1a0b] text-[#fdba74] hover:border-[#f6d594] hover:text-white',
    loginBtnClass:
      'bg-gradient-to-r from-[#92400e] via-[#d97706] to-[#b45309] text-[#fff8ec] font-bold shadow-[0_4px_20px_rgba(217,119,6,0.4)] hover:brightness-110',
    popoverClass:
      'border border-[#d97706]/35 bg-[#19120b]/98 text-[#f4ead8] shadow-[0_24px_60px_rgba(0,0,0,0.88)]',
    mobileDrawerClass: 'border-t border-[#d97706]/25 bg-[#140f0a]',
    mobileBarClass:
      'border-t border-[#d97706]/25 bg-[#140f0a]/95 text-[#dfd0b8]',
    heroBackdropStyle:
      'bg-[radial-gradient(ellipse_75%_60%_at_50%_38%,rgba(217,119,6,0.22),rgba(15,118,110,0.14)_56%,transparent_76%)]',
    sectionDividerClass: 'border-[#d97706]/22',
    surfacePrimaryClass: 'bg-[#140f0a] text-[#f4ead8]',
    surfaceMutedClass: 'bg-[#1c150e] text-[#f4ead8]',
    cardClass:
      'border-[#d97706]/30 bg-gradient-to-br from-[#1e160e]/95 via-[#18120c]/95 to-[#102024]/95 text-[#f4ead8] shadow-[0_14px_38px_rgba(8,6,3,0.68)]',
    cardAltClass: 'border-[#d97706]/26 bg-[#231910]',
    headingClass: 'text-[#f6d594]',
    bodyTextClass: 'text-[#e3d7c3]',
    mutedTextClass: 'text-[#bcae98]',
    accentTextClass: 'text-[#e59a3c]',
    accentBorderClass: 'border-[#d97706]/45',
    primaryCtaClass:
      'bg-gradient-to-r from-[#92400e] via-[#d97706] to-[#0f766e] text-[#fff8ec] font-bold shadow-[0_12px_32px_rgba(217,119,6,0.34)] hover:shadow-[0_16px_40px_rgba(217,119,6,0.45)]',
    secondaryCtaClass:
      'border-[#d97706]/45 bg-[#21170e]/90 text-[#f6d594] hover:border-[#f6d594] hover:bg-[#2d1e10]',
    footerClass: 'border-t border-[#d97706]/24 bg-[#100c08] text-[#bcae98]',
    newsStripClass:
      'border-b border-[#d97706]/35 bg-gradient-to-r from-[#2b1a0b] via-[#1c150e] to-[#0f2326] text-[#f4ead8]',
    arenaFrameClass:
      'mx-auto max-w-[1440px] sm:p-5 [&>*]:rounded-3xl [&>*]:border [&>*]:border-[#d97706]/35 [&>*]:shadow-[0_24px_70px_rgba(12,8,4,0.78)] [&>*]:overflow-hidden',
  },
};

export interface ClubThemeContextValue {
  themeId: ClubThemeId;
  theme: ClubThemeTokens;
  setThemeId: (id: ClubThemeId) => void;
}

export const ClubThemeContext = createContext<ClubThemeContextValue>({
  themeId: 'obsidian',
  theme: CLUB_THEMES.obsidian,
  setThemeId: () => {},
});

export function useClubTheme(): ClubThemeContextValue {
  return useContext(ClubThemeContext);
}

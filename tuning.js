'use strict';
// HimaDrift Rally
// Change a number below, commit to main and reload after Pages deploys.
// The speed limit is in metres per second. Multiply by 3.6 for km/h.
const vehicle = {
  acceleration: 10.5,
  topSpeed: 68.5,
  startNitro: 70,    // percent, 0 to 100
  nitroDrain: 24,    // percent per second of boost
  nitroThrust: 13.6  // extra acceleration while boosting
};

// Match each paint name to a color in the same position.
const paintNames = ['Tangerine', 'Ice white', 'Cobalt', 'Lime', 'Crimson', 'Midnight'];
const paints=['#ff6315', '#e9f5ff', '#245eea', '#bdf249', '#ed2851', '#39216a'];

// Input defaults. Players can customize these locally and reset to these values.
// Keyboard entries use KeyboardEvent.code. Touch steering uses 'stick' or 'arrows'.
const actions={gas:'Accelerate', brake:'Brake', left:'Turn left', right:'Turn right', drift:'Handbrake', boost:'Nitro', cam:'Camera', auto:'Auto drive', chart:'Route map', effects:'Effects', compare:'Compare', audio:'Sound', restart:'Restart', pause:'Pause'};
const defaults={gas:'KeyW', brake:'KeyS', left:'KeyA', right:'KeyD', drift:'Space', boost:'ShiftLeft', cam:'KeyC', auto:'KeyF', chart:'KeyG', effects:'KeyE', compare:'KeyB', audio:'KeyM', restart:'KeyR', pause:'KeyP'};
const alternate={gas:'ArrowUp', brake:'ArrowDown', left:'ArrowLeft', right:'ArrowRight', boost:'ShiftRight'};
const defaultTouch=()=>({steering:'stick',scale:1,alpha:.9,sense:1,gasAssist:false,mirror:false,layouts:{}});

// Each course has a length in metres. Keep bends and zones sorted by distance.
// Bends use [distance, heading in radians]. Ice uses [start, end].
// The stage order selects the mountain, aurora and canyon scenery in game.js.
// Stage files use a centre line measured in metres. Heading data also drives the route charts.
const courses=[
 {name:'Pinefall Pass',short:'Pinefall',nameplate:'PINEFALL',color:'#ff782f',terrain:'Powder & ice',level:'Medium',length:3200,salt:18136,sky:0xb9d0e1,fog:0xc2d5e5,
  bends:[
    [-150,0], [12,0], [103,.38], [170,.15], [261,-.42], [374,.21], [457,.52], [567,-.14], [666,-.27], [785,.35], [910,.14], [1002,-.55], [1086,-.33], [1235,.49], [1303,.25], [1389,-.31], [1502,.32], [1630,-.44], [1753,-.21], [1860,.37], [2018,.28], [2139,-.48], [2246,.17], [2351,.49], [2479,-.26], [2577,-.48], [2650,.09], [2770,.54], [2863,-.23], [2920,-.36], [3040,.38], [3130,0], [3900,0]],
  zones:[
    [0,'Pinefall Pass'], [490,'Mirror Lake'], [870,'Silver Ridge'], [1670,'North Inlet'], [2070,'Frostwood'], [2740,'Summit Run']],
  ice:[[510,854], [1690,2056]],intro:'Ease off the gas before the two frozen crossings.'},
 {name:'Aurora Bay',short:'Aurora',nameplate:'AURORA',color:'#4ee4ed',terrain:'Frozen coast',level:'Easy',length:2450,salt:876487,sky:0x16364c,fog:0x345678,
  bends:[
    [-150,0], [40,0], [191,-.28], [325,-.51], [510,-.13], [660,.43], [772,.32], [936,-.27], [1090,-.48], [1240,-.08], [1360,.27], [1480,.59], [1665,.32], [1856,-.41], [1930,-.33], [2130,.40], [2300,.18], [2400,0], [3900,0]],
  zones:[
    [0,'Aurora Bay'], [204,'Polar Strait'], [747,'Beacon Quay'], [1175,'Fjord Crossing'], [1790,'Windward Point'], [2150,'North Pier']],
  ice:[[222,728], [1194,1780], [2144,2330]],intro:'Follow the blue markers across the fjord. Long straights reward boost.'},
 {name:'Redrock Canyon',short:'Redrock',nameplate:'REDROCK',color:'#ffb341',terrain:'Desert gravel',level:'Hard',length:3680,salt:413064,sky:0xffc481,fog:0xefbc9c,
  bends:[
    [-150,0], [17,0], [125,-.51], [197,-.35], [315,.54], [400,.70], [555,-.58], [619,-.49], [722,.31], [852,.65], [956,-.19], [1104,-.77], [1208,.24], [1330,.65], [1451,-.54], [1554,-.33], [1634,.32], [1729,.73], [1870,-.64], [1954,-.52], [2079,.36], [2179,.66], [2271,-.11], [2349,-.66], [2460,.42], [2566,.63], [2681,-.55], [2755,-.62], [2899,.53], [3004,.65], [3115,-.37], [3234,-.71], [3377,.53], [3527,-.26], [3640,0], [4210,0]],
  zones:[
    [0,'Redrock Canyon'], [510,'Twin Arches'], [1190,'Copper Ridge'], [1930,'Dry River'], [2650,'Sunset Mesa'], [3310,'Dust Bowl']],
  ice:[],intro:'Brake before the switchbacks and drift to recharge nitro.'}
];

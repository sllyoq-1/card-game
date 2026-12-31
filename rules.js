// Combat and persistence are independent of the renderer and its animation clock.
const Mist = (() => {
  'use strict';

  // Keep one source of truth for the collection, deck builder, tooltips and combat.
  const cards = {};
  const icons = [
    'sword', 'shield', 'knot', 'flash',
    'spikes', 'tower', 'spear', 'hammer', 'anchor', 'helm', 'shards', 'bell', 'chain', 'hourglass',
    'arrow', 'bow', 'wing', 'rain', 'feather', 'crown', 'skull', 'dagger', 'eye', 'swirl',
    'rune', 'wave', 'crystal', 'drop', 'heart', 'sun', 'moon', 'frost', 'star', 'fire'
  ];
  function pack(owner, entries) {
    for (const [key, name, cost, values] of entries) {
      const kind = values.damage ? 'attack' : values.block ? 'guard' : 'magic';
      const art = Object.keys(cards).length;
      cards[key] = { key, name, owner, cost, kind, art, icon: icons[art], ...values };
    }
  }
  pack('all', [
    ['slash', '破雾斩', 1, { damage: 6 }],
    ['guard', '潮纹守势', 1, { block: 6 }],
    ['bind', '盐雾缚足', 1, { damage: 3, weaken: 2 }],
    ['spark', '拾光', 0, { draw: 2 }]
  ]);
  pack('guardian', [
    ['thorn', '礁盾反击', 1, { damage: 3, block: 3 }],
    ['bulwark', '孤城铁壁', 2, { block: 11, counter: 2 }],
    ['ram', '撞潮', 1, { damage: 4, scaling: 'armor' }],
    ['hammer', '碎钟', 2, { damage: 12, scaling: 'fortified' }],
    ['anchor', '抛锚', 1, { block: 5, draw: 1 }],
    ['riposte', '荆棘壁垒', 1, { block: 4, counter: 3 }],
    ['hull', '补甲', 0, { block: 2 }],
    ['breakwater', '分浪斧', 2, { damage: 8, block: 5 }],
    ['chain', '锁链鞭', 1, { damage: 5, weaken: 1 }],
    ['relay', '换防', 1, { block: 4, carry: 2 }]
  ]);
  pack('ranger', [
    ['quickshot', '追风箭', 1, { damage: 4, draw: 1 }],
    ['pierce', '穿云矢', 2, { damage: 12, scaling: 'follow' }],
    ['pursuit', '逐影', 1, { damage: 5, scaling: 'pursuit' }],
    ['volley', '逆潮回旋', 2, { damage: 9, draw: 2 }],
    ['footwork', '踏浪步', 1, { block: 6, scaling: 'dodge' }],
    ['feathers', '掩护射击', 1, { damage: 4, block: 4 }],
    ['smoke', '烟幕', 0, { weaken: 2 }],
    ['jab', '袖箭', 0, { damage: 2 }],
    ['sniper', '静默狙击', 2, { damage: 11, scaling: 'opening' }],
    ['sidestep', '闪身', 1, { block: 5, draw: 1 }]
  ]);
  pack('mage', [
    ['undertow', '沉潮咒', 1, { damage: 4, weaken: 2 }],
    ['deluge', '海啸', 2, { damage: 11, spend: 3 }],
    ['shell', '贝壳结界', 1, { block: 4, spend: 2 }],
    ['surge', '涌泉', 1, { damage: 5, spend: 2 }],
    ['ebb', '治愈之泉', 1, { block: 4, heal: 2 }],
    ['mirror', '水镜', 1, { block: 5, draw: 1 }],
    ['moon', '月华', 0, { damage: 2 }],
    ['frost', '霜潮', 2, { damage: 8, weaken: 3 }],
    ['scroll', '群星残卷', 2, { damage: 10, draw: 2 }],
    ['spring', '潮汐回响', 2, { damage: 8, block: 4, spend: 2 }]
  ]);

  const roles = {
    guardian: {
      name: '潮纹守卫', art: 0, style: '叠甲反击', hp: 36,
      passive: '挡住全部伤害反击 3，护甲强化撞潮',
      resource: '护甲能强化撞潮和碎钟。完全格挡后反击，本回合的反击增伤一并结算。',
      skill: '坚壁', power: '获得 6 护甲'
    },
    ranger: {
      name: '雾刃游侠', art: 1, style: '连击追猎', hp: 34,
      passive: '每回合首次攻击后，后续攻击牌伤害 +1',
      resource: '本回合攻击过即进入连击。追猎也能启动连击，连击状态在回合结束时清空。',
      skill: '追猎', power: '造成 4 伤害，启动连击，抽 1 张'
    },
    mage: {
      name: '潮汐术师', art: 2, style: '蓄印施法', hp: 37,
      passive: '非耗印牌获得 1 枚潮印，最多 3 枚',
      resource: '潮印跨回合保留。耗印牌自动消耗全部潮印，按枚数强化伤害或护甲。没有潮印也能使用。',
      skill: '汲潮', power: '回复 4，削弱 2，获得 1 枚潮印'
    }
  };
  for (const [id, duplicate] of Object.entries({ guardian: 'thorn', ranger: 'feathers', mage: 'undertow' })) {
    roles[id].deck = Object.keys(cards).filter(k => ['all', id].includes(cards[k].owner)).concat(duplicate);
  }

  const taskLimit = 3;
  const tasks = [
    { key: 'attacks', title: '锋芒毕露', goal: 5, objective: '打出 5 张攻击牌', reward: '后续攻击牌伤害 +1' },
    { key: 'block', title: '坚守阵线', goal: 18, objective: '累计获得 18 护甲', reward: '回复 5，溢出转护甲' },
    { key: 'damage', title: '破钟之势', goal: 32, objective: '造成 32 伤害', reward: '下回合能量 +1，抽牌 +1' },
    { key: 'cards', title: '疾风连携', goal: 7, objective: '打出 7 张手牌', reward: '立即抽 2 张，回能 1' },
    { key: 'perfect', title: '无漏之盾', goal: 2, objective: '完全格挡 2 次攻击', reward: '后续每回合护甲 +2' },
    { key: 'rush', title: '一气呵成', goal: 2, objective: '两回合各出至少 3 张牌', reward: '下张攻击牌伤害 +7' }
  ];

  // Damage is per hit. The cue and the actual attack are always computed together.
  const stages = [
    {
      name: '潮汐回廊', boss: '沉钟看守', hp: 105, trait: '破钟',
      intro: '每 3 回合重击一次。重击回合打出两张攻击牌，可打断蓄力，重击伤害减少 9。',
      moves: [['试锋', 11], ['余响', 14], ['沉钟坠', 25]]
    },
    {
      name: '烬帆港', boss: '赤弦船长', hp: 116, trait: '截箭',
      intro: '每支箭都受削弱影响。三连射时护甲达到 8 可挡掉最后一箭。',
      moves: [['齐射', 7, 2], ['燃弦', 7, 2], ['火雨', 8, 3], ['穿帆', 16]]
    },
    {
      name: '断礁海渊', boss: '沧海巨蟒', hp: 106, trait: '裂鳞',
      intro: '每回合重生 5 点鳞甲。单次伤害达到 10 可先击碎余下的鳞甲，再造成全额伤害。',
      moves: [['游猎', 13], ['绞杀', 16], ['深潜', 12], ['碎礁', 17]],
      shield: 5
    },
    {
      name: '空相禅院', boss: '无面禅师', hp: 116, trait: '噬心',
      intro: '每次出手按生命伤害吸血，最多 4。完全格挡时反噬首领 1 点。',
      moves: [['问心', 14], ['摄魂', 16], ['空相', 12], ['万念俱寂', 17]],
      drain: 4
    },
    {
      name: '日蚀龙宫', boss: '蚀日龙王', hp: 116, trait: '日蚀',
      intro: '生命降至一半即刻进入日蚀，攻击 +3。日蚀时，每回合从第 4 张牌起，每张使本轮攻击额外 +1。',
      moves: [['龙爪', 13], ['焚潮', 14], ['裂海', 12], ['天陨', 17]],
      rage: 3
    }
  ];
  const hardMode = mode => mode === 'hard';
  function maxEnemy(level, mode) {
    const hp = stages[level].hp;
    return hardMode(mode) ? Math.ceil(hp * 1.06) : hp;
  }
  for (const [i, s] of stages.entries()) {
    s.hardHp = maxEnemy(i, 'hard');
    s.attacks = s.moves.map(m => m[1]);
  }

  // Mulberry32 gives each battle its own stream, including across a save/load.
  function roll(battle) {
    let x = battle.seed = (battle.seed + 0x6D2B79F5) >>> 0;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(source, battle) {
    const list = source.slice();
    for (let i = list.length - 1; i > 0; --i) {
      const j = Math.floor(roll(battle) * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  // Static collection descriptions and in-battle previews share the resolver.
  const scaling = {
    armor: ['每 2 护甲 +1，最多 +6', g => Math.min(6, Math.floor(g.block / 2))],
    fortified: ['有 6 护甲时 +4', g => g.block >= 6 ? 4 : 0],
    follow: ['连击额外 +5', g => g.combo ? 5 : 0],
    pursuit: ['连击额外 +4', g => g.combo ? 4 : 0],
    dodge: ['连击护甲 +3', g => g.combo ? 3 : 0],
    opening: ['本回合首次攻击 +5', g => !g.combo ? 5 : 0]
  };

  function values(card, g) {
    const v = typeof card === 'string' ? cards[card] : card;
    const extra = g && v.scaling ? scaling[v.scaling][1](g) : 0;
    const charge = v.spend && g ? v.spend * g.seals : 0;
    const bonus = g ? g.bonus + g.nextDamage + (g.id === 'ranger' && g.combo ? 1 : 0) : 0;
    return {
      damage: v.damage ? v.damage + bonus + charge + extra : 0,
      block: (v.block || 0) + (!v.damage ? charge + extra : 0),
      weaken: v.weaken || 0, heal: v.heal || 0, draw: v.draw || 0,
      counter: v.counter || 0, carry: v.carry || 0
    };
  }

  function describe(key, g) {
    const c = typeof key === 'string' ? cards[key] : key;
    const v = values(c, g);
    const lines = [];
    if (v.damage) lines.push('造成 ' + v.damage + ' 伤害');
    if (v.block) lines.push('获得 ' + v.block + ' 护甲');
    if (v.draw) lines.push('抽 ' + v.draw + ' 张牌');
    if (v.weaken) lines.push('本回合削弱 ' + v.weaken);
    if (v.heal) lines.push('回复 ' + v.heal + ' 生命');
    if (v.carry) lines.push('下回合护甲 +' + v.carry);
    if (v.counter) lines.push('本回合反击 +' + v.counter);
    if (c.scaling) {
      const [rule, extra] = scaling[c.scaling];
      const applied = g && extra(g);
      lines.push(applied ? '已含' + (c.scaling === 'armor' || c.scaling === 'fortified' ?
        '护甲加成' : c.scaling === 'opening' ? '先手加成' : '连击加成') + ' +' + applied : rule);
    }
    if (c.spend) lines.push(g?.seals ? '耗 ' + g.seals + ' 印，已含 +' + c.spend * g.seals :
      '耗尽潮印，每枚' + (c.damage ? '伤害' : '护甲') + '+' + c.spend);
    return lines.join('\n');
  }

  class Battle {
    constructor(id, level = 0, mode = 'normal', seed = Math.random() * 4294967296) {
      if (!Object.hasOwn(roles, id) || !Number.isInteger(level) || !stages[level] ||
          !['normal', 'hard'].includes(mode)) throw new Error('无效的职业、关卡或难度');
      this.id = id;
      this.level = level;
      this.mode = mode;
      this.seed = seed >>> 0;
      this.hp = this.role.hp;
      this.enemy = this.enemyMax;
      this.turn = this.block = this.weaken = this.bonus = this.played = 0;
      this.nextDamage = this.nextEnergy = this.ward = this.carry = this.seals = 0;
      this.maxEnergy = 3;
      this.readyAt = 1;
      this.hand = [];
      this.deck = shuffle(this.role.deck.map((key, uid) => ({ key, uid })), this);
      this.discard = [];
      this.tasks = [];
      this.pool = shuffle(tasks, this);
      this.phase = 'next';
      this.nextTurn();
    }
    get role() { return roles[this.id]; }
    get stage() { return stages[this.level]; }
    get enemyMax() { return maxEnemy(this.level, this.mode); }
    get enraged() { return !!this.stage.rage && this.enemy * 2 <= this.enemyMax; }
    get cooldown() { return Math.max(0, this.readyAt - this.turn); }
    // Keep the resolved attack visible while the renderer finishes its animation.
    get defenseAtImpact() { return this.block || this.spentBlock; }
    get remaining() { return taskLimit - this.tasks.length; }
    get completed() { return this.tasks.filter(t => t.done).length; }
    get skillDamage() { return 4; }
    get skillText() { return this.role.power; }
    get statusText() {
      const status = this.id === 'guardian' ? '全挡反击 ' + this.counter :
        this.id === 'ranger' ? (this.combo ? '连击 · 伤害 +1' : '尚未连击') : '潮印 ' + this.seals + '/3';
      return [status, this.bonus && '伤害 +' + this.bonus, this.ward && '护甲 +' + this.ward,
        this.carry && '下回合护甲 +' + this.carry,
        this.nextDamage && '下击 +' + this.nextDamage, this.nextEnergy && '下回合能量 +1'].filter(Boolean).join(' · ');
    }

    // No shield, damage modifier or trigger may change between forecast and endTurn.
    move(turn = this.turn) {
      const current = turn === this.turn;
      const moves = this.stage.moves;
      const [name, strength, count = 1] = moves[(turn - 1) % moves.length];
      const fatigue = Math.max(0, turn - 8);
      let attack = strength + fatigue + Number(hardMode(this.mode));
      let hits = count;
      let text;
      switch (this.level) {
        case 0: {
          const interrupted = current && this.attackCount >= 2;
          if (turn % 3) text = '坠钟回合出 2 张攻击牌可减伤 9';
          else if (interrupted) {
            attack -= 9;
            text = '已打断蓄力，重击 −9';
          } else text = '再打 ' + (2 - (current ? this.attackCount : 0)) + ' 张攻击牌，重击 −9';
          break;
        }
        case 1:
          if (count === 3 && current && this.defenseAtImpact >= 8) {
            --hits;
            text = '截箭成功，少射一箭';
          } else text = count === 3 ? '本回合叠到 8 护甲可截掉一箭' :
            count > 1 ? '削弱会降低每一箭的伤害' : '单发重箭，优先格挡';
          break;
        case 2:
          text = this.shield ? '单次 10 点伤害可先击碎鳞甲' : '鳞甲已破，下回合重生';
          break;
        case 3:
          text = current && this.defenseAtImpact >= Math.max(1, attack - this.weaken) ?
            '已能完全格挡，反噬 1' : '完全格挡反噬 1，否则吸血至多 4';
          break;
        case 4:
          if (this.enraged) {
            const over = current ? Math.max(0, this.turnCards - 3) : 0;
            attack += this.stage.rage + over;
            text = '第 4 张起每张牌令龙王攻击 +1';
          } else text = '降至 ' + Math.floor(this.enemyMax / 2) + ' 血即刻日蚀，攻击 +3';
          break;
      }
      attack = Math.max(1, attack - (current ? this.weaken : 0));
      return { name, text, hits, attack, total: hits * attack };
    }

    get hits() { return this.move().hits; }
    get intent() { return this.move().attack; }
    get forecast() {
      const current = this.move();
      const next = this.move(this.turn + 1);
      current.next = next.name + ' ' + next.attack + (next.hits > 1 ? ' × ' + next.hits : '');
      return current;
    }
    get traitText() {
      let text;
      switch (this.level) {
        case 0: text = this.turn % 3 ? '距坠钟 ' + (3 - this.turn % 3) + ' 回合' :
          '破钟 ' + Math.min(2, this.attackCount) + '/2'; break;
        case 1: text = this.turn % 4 === 3 ? '截箭 ' + Math.min(8, this.defenseAtImpact) + '/8' : '连弩 · 火雨可截箭'; break;
        case 2: text = '鳞甲 ' + this.shield + '/' + this.stage.shield; break;
        case 3: text = '噬心 · 吸血上限 ' + this.stage.drain; break;
        case 4: text = this.enraged ? '日蚀 · 本回合已出 ' + this.turnCards + ' 张' : '龙怒 · 半血变身'; break;
      }
      return text + (this.turn > 8 ? ' · 久战 +' + (this.turn - 8) : '');
    }

    damageOf(card) { return values(card, this).damage; }
    preview(card) { return values(card, this); }
    describe(card) { return describe(card, this); }

    draw(count) {
      let drawn = 0;
      while (drawn < count) {
        if (!this.deck.length) this.deck = shuffle(this.discard.splice(0), this);
        if (!this.deck.length) break;
        this.hand.push(this.deck.pop());
        ++drawn;
      }
      return drawn;
    }

    takeTask() {
      if (this.phase !== 'player' || !this.remaining) return;
      const task = { ...this.pool.pop(), progress: 0, done: false };
      if (task.key === 'rush') this.rushStart = this.turnCards;
      this.tasks.push(task);
      return task;
    }

    // Count actions after acceptance only. Rewards never recursively earn rewards.
    settle(event) {
      event.notes ||= [];
      event.rewards = [];
      for (const task of this.tasks) {
        if (task.done) continue;
        task.progress = Math.min(task.goal, task.progress + (event[task.key] || 0));
        if (task.progress < task.goal) continue;
        task.done = true;
        let message = task.reward;
        switch (task.key) {
          case 'attacks': ++this.bonus; break;
          case 'block': {
            const healed = Math.min(5, this.role.hp - this.hp);
            this.hp += healed;
            this.block += 5 - healed;
            message = [healed && '生命 +' + healed, healed < 5 && '护甲 +' + (5 - healed)].filter(Boolean).join('，');
            break;
          }
          case 'damage': this.nextEnergy = 1; break;
          case 'cards':
            message = '抽 ' + this.draw(2) + ' 张，能量 +1';
            ++this.energy;
            this.maxEnergy = Math.max(this.maxEnergy, this.energy);
            break;
          case 'perfect': this.ward = 2; break;
          case 'rush': this.nextDamage = 7; break;
        }
        event.rewards.push({ key: task.key, title: task.title, message });
      }
      if (!this.enemy) this.phase = 'won';
      return event;
    }

    nextTurn() {
      if (this.phase !== 'next') return;
      this.phase = 'player';
      ++this.turn;
      this.maxEnergy = 3 + this.nextEnergy;
      this.energy = this.maxEnergy;
      this.shield = this.stage.shield || 0;
      this.combo = this.weaken = this.attackCount = this.turnCards = this.rushStart = 0;
      this.counter = this.id === 'guardian' ? 3 : 0;
      this.spentBlock = 0;
      this.block = this.carry + this.ward;
      const draw = this.draw(5 + this.nextEnergy);
      this.carry = this.nextEnergy = 0;
      return this.settle({ block: this.block, draw });
    }

    hit(amount, notes = []) {
      if (this.shield && amount >= 10) {
        this.shield = 0;
        notes.push('击碎鳞甲');
      }
      const blocked = Math.min(this.shield, amount);
      const damage = Math.min(this.enemy, amount - blocked);
      this.shield -= blocked;
      const wasEnraged = this.enraged;
      this.enemy -= damage;
      if (this.enemy && this.enraged && !wasEnraged) notes.push('日蚀降临');
      return { damage, blocked };
    }

    play(uid) {
      if (this.phase !== 'player') return;
      const index = this.hand.findIndex(item => item.uid === uid);
      if (index < 0) return;
      const card = cards[this.hand[index].key];
      if (card.cost > this.energy) return;
      const v = this.preview(card);
      const [played] = this.hand.splice(index, 1);
      const notes = [];
      ++this.turnCards;
      ++this.played;
      this.energy -= card.cost;
      const event = {
        name: card.name, notes, cards: 1, attacks: card.damage ? 1 : 0, rush: this.turnCards - this.rushStart === 3 ? 1 : 0,
        ...this.hit(v.damage, notes), block: v.block, weaken: v.weaken,
        draw: this.draw(v.draw)
      };
      if (card.damage) {
        ++this.attackCount;
        this.nextDamage = 0;
        if (this.id === 'ranger') ++this.combo;
      }
      if (this.id === 'mage') {
        if (card.spend) {
          if (this.seals) notes.push('耗印 ' + this.seals);
          this.seals = 0;
        } else this.seals = Math.min(3, this.seals + 1);
      }
      if (v.heal) {
        event.heal = Math.min(v.heal, this.role.hp - this.hp);
        this.hp += event.heal;
      }
      this.block += event.block;
      this.weaken += event.weaken;
      this.counter += v.counter;
      this.carry += v.carry;
      if (v.counter) notes.push('反击 +' + v.counter);
      if (v.carry) notes.push('下回合护甲 +' + v.carry);
      if (this.enraged && this.turnCards > 3 && this.enemy) notes.push('超额出牌加攻累计 +' + (this.turnCards - 3));
      // Even reward draws finish before discard, so a card cannot redraw itself.
      this.settle(event);
      this.discard.push(played);
      return event;
    }

    skill() {
      if (this.phase !== 'player' || this.cooldown) return;
      this.readyAt = this.turn + 3;
      const event = { name: this.role.skill, notes: [] };
      if (this.id === 'guardian') {
        event.block = 6;
        this.block += event.block;
      } else if (this.id === 'ranger') {
        Object.assign(event, this.hit(this.skillDamage, event.notes));
        event.draw = this.draw(1);
        ++this.combo;
      } else {
        event.heal = Math.min(4, this.role.hp - this.hp);
        this.hp += event.heal;
        event.weaken = 2;
        this.weaken += event.weaken;
        this.seals = Math.min(3, this.seals + 1);
      }
      return this.settle(event);
    }

    endTurn() {
      if (this.phase !== 'player') return;
      const move = this.move();
      const attack = move.total;
      const absorbed = Math.min(this.block, attack);
      const lost = Math.min(this.hp, attack - absorbed);
      this.hp -= lost;
      const drained = Math.min(lost, this.stage.drain || 0, this.enemyMax - this.enemy);
      this.enemy += drained;
      const notes = [];
      if (drained) notes.push('汲取 ' + drained);
      const reflect = lost ? 0 : this.counter + (this.stage.drain ? 1 : 0);
      const { damage: counter, blocked } = this.hit(reflect, notes);
      if (blocked) notes.push('鳞甲抵挡反击 ' + blocked);
      if (counter) notes.push('反击 ' + counter);
      this.discard.push(...this.hand.splice(0));
      this.spentBlock = this.block;
      this.block = 0;
      this.phase = this.hp ? 'next' : 'lost';
      return this.settle({
        name: move.name, attack, hits: move.hits, absorbed, lost, drained, notes,
        perfect: lost ? 0 : 1, counter, damage: counter, blocked
      });
    }

    // Save only variable state. Never trust serialized card effects or objective text.
    toJSON() {
      return {
        ...this, version: 1,
        pool: this.pool.map(t => t.key),
        tasks: this.tasks.map(({ key, progress }) => ({ key, progress }))
      };
    }

    static restore(data) {
      if (typeof data === 'string') data = JSON.parse(data);
      function check(ok) { if (!ok) throw new Error('战斗存档无效'); }
      check(data?.version === 1 && typeof data.id === 'string' && Number.isInteger(data.level));
      const g = new Battle(data.id, data.level, data.mode, 1);
      check(data.mode === g.mode);
      for (const key of Object.keys(g)) {
        if (typeof g[key] !== 'number') continue;
        check(Number.isSafeInteger(data[key]) && data[key] >= 0);
        g[key] = data[key];
      }
      check(g.turn > 0 && g.hp <= g.role.hp && g.enemy <= g.enemyMax && g.seals <= 3);
      check(g.maxEnergy >= 3 && g.maxEnergy <= 5 && g.energy <= g.maxEnergy && g.seed <= 0xffffffff);
      check(['player', 'next', 'won', 'lost'].includes(data.phase));
      check((data.phase === 'won') === !g.enemy && (data.phase === 'lost') === !g.hp);
      g.phase = data.phase;
      const used = new Set();
      for (const pile of ['deck', 'discard', 'hand']) {
        check(Array.isArray(data[pile]) && data[pile].length <= g.role.deck.length);
        g[pile] = data[pile].map(({ key, uid }) => {
          check(Number.isInteger(uid) && typeof key === 'string' && g.role.deck[uid] === key && !used.has(uid));
          used.add(uid);
          return { key, uid };
        });
      }
      check(used.size === g.role.deck.length);
      check(Array.isArray(data.tasks) && data.tasks.length <= taskLimit && Array.isArray(data.pool));
      check(data.tasks.length + data.pool.length === tasks.length);
      const available = new Map(tasks.map(t => [t.key, t]));
      const take = key => {
        const t = available.get(key);
        check(available.delete(key));
        return t;
      };
      g.pool = data.pool.map(take);
      g.tasks = data.tasks.map(({ key, progress }) => {
        const t = take(key);
        check(Number.isInteger(progress) && progress >= 0 && progress <= t.goal);
        return { ...t, progress, done: progress === t.goal };
      });
      return g;
    }
  }

  return { Battle, roles, cards, tasks, taskLimit, stages, describe, maxEnemy };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Mist;

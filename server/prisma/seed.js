// Demo podaci za Vektor (iz dizajna). Pokretanje: npm run seed  (briše sve i pravi iznova)
import 'dotenv/config';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const PASSWORD = 'vektor123';
const trees = JSON.parse(fs.readFileSync(new URL('./data/trees.json', import.meta.url), 'utf8'));

let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const daysAgo = (d) => new Date(Date.now() - d * 86400000);

async function wipe() {
  for (const m of ['notification', 'savedPost', 'post', 'talent', 'comment', 'question', 'submission', 'progress', 'mentorBranch', 'treeMembership', 'node', 'branch', 'tree', 'studentProfile', 'user', 'organization']) {
    await prisma[m].deleteMany();
  }
}

const LESSON_OHM = `Pre nego što upališ svoju prvu LED diodu, treba da znaš tri veličine. **Napon** (U, u voltima) je ono što „gura" elektrone kroz kolo. **Struja** (I, u amperima) govori koliko naelektrisanja prođe u sekundi. **Otpor** (R, u omima) koči struju.

![Slika 1. Najjednostavnije kolo sa LED diodom: baterija, otpornik i dioda vezani jedno za drugim.](/img/ohm-circuit.svg)

## Ohmov zakon

Sve tri veličine povezuje jedna formula. Ako znaš bilo koje dve, treću izračunaš.

\`\`\`
U = I · R        (napon = struja × otpor)
I = U / R        R = U / I
\`\`\`

## Zašto LED treba otpornik

Crvena LED dioda „uzme" oko 2 V i podnosi oko 20 mA. Baterija daje 9 V, pa na otporniku ostaje 7 V. Iz Ohmovog zakona: R = 7 V / 0,02 A = 350 Ω. Uzimamo najbližu standardnu vrednost, 330 Ω ili 390 Ω.

> **Savet:** duža nožica LED diode je plus (anoda). Ako je okreneš naopako, neće se pokvariti, samo neće svetleti.`;

const TASK_PETLJE = `Program prvo učitava broj **n**, a zatim **n** celih brojeva. Ispiši najveći učitani broj i prosek svih brojeva, razdvojene razmakom.`;

const CONTENT = {
  t4: LESSON_OHM,
  t3: TASK_PETLJE,
};
const CONFIG = {
  t4: { quiz: { question: 'Napon je 5 V, a otpor 250 Ω. Kolika je struja?', options: ['0,02 mA', '20 mA', '1250 mA'], correct: 1, explain: 'I = U / R = 5 V / 250 Ω = 0,02 A = 20 mA.' } },
  t3: {
    kinds: ['CODE', 'TEXT', 'FILE'],
    criteria: ['da program radi i za n = 1', 'da prosek nije zaokružen na ceo broj', 'jasna imena promenljivih'],
    sample: { input: '5\n3 9 2 7 4', output: '9 5' },
  },
};
const DIFFICULTY = { t3: 'Srednje' };

async function main() {
  await wipe();
  const hash = await bcrypt.hash(PASSWORD, 10);

  // ===== Admin =====
  await prisma.user.create({ data: { email: 'admin@vektor.rs', passwordHash: hash, firstName: 'Administrator', lastName: 'Vektora', role: 'ADMIN' } });

  // ===== Organizacije + mentori =====
  const orgDefs = [
    { key: 'volta', name: 'Volta Systems', type: 'COMPANY', city: 'Kragujevac', email: 'kontakt@volta.primer', desc: 'Firma za ugrađene sisteme i backend razvoj.', status: 'ACTIVE' },
    { key: 'tf', name: 'Tehnički fakultet', type: 'FACULTY', city: 'Kragujevac', email: 'dekanat@tf.primer', desc: 'Studije tehnike i računarstva.', status: 'ACTIVE' },
    { key: 'nimbus', name: 'Nimbus Labs', type: 'COMPANY', city: 'Novi Sad', email: 'hello@nimbus.primer', desc: 'Softverski startap.', status: 'ACTIVE' },
    { key: 'mf', name: 'Medicinski fakultet', type: 'FACULTY', city: 'Beograd', email: 'info@mf.primer', desc: 'Medicina, stomatologija, farmacija.', status: 'ACTIVE' },
    { key: 'pixel', name: 'Pixelhaus studio', type: 'COMPANY', city: 'Niš', email: 'studio@pixelhaus.primer', desc: 'Dizajn studio.', status: 'ACTIVE' },
    { key: 'ef', name: 'Ekonomski fakultet', type: 'FACULTY', city: 'Niš', email: 'info@ef.primer', desc: 'Ekonomija i menadžment.', status: 'PENDING' },
  ];
  const org = {};
  for (const o of orgDefs) {
    org[o.key] = await prisma.organization.create({
      data: {
        name: o.name, type: o.type, city: o.city, email: o.email, description: o.desc, status: o.status,
        allowPrivateTree: o.key === 'volta' || o.key === 'tf',
        users: { create: { email: o.email, firstName: o.name, lastName: '', role: 'ORG', status: o.status === 'ACTIVE' ? 'ACTIVE' : 'INVITED', passwordHash: o.status === 'ACTIVE' ? hash : null,
          ...(o.status === 'ACTIVE' ? {} : { inviteToken: 'seed-invite-ekonomski-fakultet', inviteExpires: new Date(Date.now() + 30 * 86400000) }) } },
      },
    });
  }

  const mentorDefs = [
    ['jelena', 'volta', 'Jelena', 'Marković', 'jelena.m@volta.primer'],
    ['marko', 'volta', 'Marko', 'Petrović', 'marko.p@volta.primer'],
    ['dusan', 'volta', 'Dušan', 'Simić', 'dusan.s@volta.primer'],
    ['katarina', 'volta', 'Katarina', 'Radić', 'katarina.r@volta.primer', true],
    ['ivana', 'tf', 'prof. Ivana', 'Jovanović', 'ivana.j@tf.primer'],
    ['luka', 'nimbus', 'Luka', 'Pavlović', 'luka.p@nimbus.primer'],
    ['nikola', 'pixel', 'Nikola', 'Ilić', 'nikola.i@pixelhaus.primer'],
    ['sanja', 'mf', 'dr Sanja', 'Kostić', 'sanja.k@mf.primer'],
  ];
  const mentor = {};
  for (const [key, o, fn, ln, email, invited] of mentorDefs) {
    mentor[key] = await prisma.user.create({
      data: { email, firstName: fn, lastName: ln, role: 'MENTOR', orgId: org[o].id, status: invited ? 'INVITED' : 'ACTIVE', passwordHash: invited ? null : hash,
        ...(invited ? { inviteToken: 'seed-invite-katarina', inviteExpires: new Date(Date.now() + 30 * 86400000) } : {}) },
    });
  }
  const mentorBySignature = (sig) => {
    const [name, orgName] = sig.split(' · ');
    return Object.values(mentor).find((m) => `${m.firstName} ${m.lastName}` === name) && { m: Object.values(mentor).find((x) => `${x.firstName} ${x.lastName}` === name), orgName };
  };

  // ===== Stabla i grane =====
  const general = await prisma.tree.create({ data: { name: 'Opšte stablo', kind: 'GENERAL', description: 'Zajedničko stablo za sve učenike.' } });
  const volta = await prisma.tree.create({
    data: { name: 'Volta Akademija', kind: 'PRIVATE', orgId: org.volta.id, enabled: true, description: 'Privatno stablo firme Volta Systems.' },
  });
  await prisma.tree.create({ data: { name: 'Tehnički fakultet', kind: 'PRIVATE', orgId: org.tf.id, enabled: false, entryMode: 'CODE', joinCode: 'TF2027' } });

  const branchIdx = {}; // "treeId|label" -> branch
  const mkBranch = async (treeId, name, parent, pos) => {
    const b = await prisma.branch.create({ data: { treeId, name, parentId: parent?.id || null, position: pos } });
    branchIdx[`${treeId}|${parent ? `${parent.name} · ` : ''}${name}`] = b;
    return b;
  };
  const tops = {
    Tehnologija: ['Programiranje', 'Elektronika'],
    'Prirodne nauke': ['Fizika', 'Matematika'],
    Dizajn: [],
    'Medicina i biologija': [],
    Ekonomija: [],
    'Društvene nauke': [],
  };
  let pos = 0;
  for (const [t, kids] of Object.entries(tops)) {
    const tb = await mkBranch(general.id, t, null, pos++);
    let k = 0;
    for (const c of kids) await mkBranch(general.id, c, tb, k++);
  }
  let vp = 0;
  for (const n of ['Uvod', 'Embedded', 'Backend', 'QA']) await mkBranch(volta.id, n, null, vp++);

  // mentori -> grane
  const assign = { jelena: [[general, 'Tehnologija · Programiranje'], [volta, 'Backend']], marko: [[general, 'Tehnologija · Elektronika'], [volta, 'Embedded']], dusan: [[volta, 'QA']], katarina: [[volta, 'Backend']] };
  for (const [k, list] of Object.entries(assign)) {
    for (const [tr, label] of list) await prisma.mentorBranch.create({ data: { userId: mentor[k].id, branchId: branchIdx[`${tr.id}|${label}`].id } });
  }

  // ===== Tačke =====
  const nodeIds = {}; // `${treeKey}:${id}` -> db id
  const nodeRows = {};
  const treeRec = { opste: general, volta };
  for (const [tk, def] of Object.entries(trees)) {
    const tree = treeRec[tk];
    const byId = Object.fromEntries(def.nodes.map((n) => [n.id, n]));
    const branchOf = (n) => {
      if (n.t === 'S') return null;
      let src = n;
      if (n.t === 'G') src = byId[n.p];
      return branchIdx[`${tree.id}|${src.br}`] || null;
    };
    for (const n of def.nodes) {
      const ms = n.mentor ? mentorBySignature(n.mentor) : null;
      const row = await prisma.node.create({
        data: {
          treeId: tree.id,
          branchId: branchOf(n)?.id,
          type: { S: 'START', L: 'LESSON', Z: 'TASK', G: 'GOAL' }[n.t],
          title: n.title,
          description: n.desc,
          content: CONTENT[n.id] || (n.t === 'L' || n.t === 'Z' ? n.desc : null),
          xp: n.xp,
          minutes: n.min,
          difficulty: DIFFICULTY[n.id] || null,
          x: n.x,
          y: n.y,
          config: CONFIG[n.id] || (n.t === 'Z' ? { kinds: ['CODE', 'TEXT', 'FILE'] } : undefined),
          authorId: ms?.m.id,
          orgId: ms?.m.orgId,
        },
      });
      nodeIds[`${tk}:${n.id}`] = row.id;
      nodeRows[`${tk}:${n.id}`] = row;
    }
    for (const n of def.nodes) if (n.p) await prisma.node.update({ where: { id: nodeIds[`${tk}:${n.id}`] }, data: { parentId: nodeIds[`${tk}:${n.p}`] } });
  }
  const N = (k) => nodeIds[k];

  // ===== Učenici =====
  const mkStudent = (fn, ln, school, city, extra = {}) =>
    prisma.user.create({
      data: {
        email: `${fn.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'dj')}.${ln[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'dj')}@primer.rs`,
        passwordHash: hash, firstName: fn, lastName: ln, role: 'STUDENT',
        student: { create: { school, city, grade: '2. razred srednje', interests: ['Programiranje', 'Elektronika', 'Fizika'], phone: extra.phone || null, shareContact: extra.share ?? true, xp: extra.xp ?? 0, streak: extra.streak ?? 0, lastActiveOn: new Date() } },
        memberships: { create: [{ treeId: general.id }, ...(extra.volta ? [{ treeId: volta.id }] : [])] },
      },
    });

  const ana = await mkStudent('Ana', 'Nikolić', 'Gimnazija', 'Kragujevac', { xp: 1240, streak: 7, phone: '065 987 6543', volta: true });
  const others = [
    ['Stefan', 'Jović', 'Gimnazija', 'Kragujevac', { phone: '064 123 4567', volta: true }],
    ['Mina', 'Đorđević', 'Tehnička škola', 'Niš', {}],
    ['Lazar', 'Stanković', 'Gimnazija', 'Novi Sad', {}],
    ['Teodora', 'Pešić', 'Elektrotehnička škola', 'Beograd', { share: false, volta: true }],
    ['Vuk', 'Ristić', 'Gimnazija', 'Čačak', { phone: '063 555 0101', volta: true }],
    ['Sara', 'Milić', 'Gimnazija', 'Kraljevo', {}],
    ['Andrej', 'Popović', 'Tehnička škola', 'Subotica', {}],
    ['Lena', 'Tomić', 'Gimnazija', 'Kragujevac', {}],
    ['Filip', 'Marić', 'Gimnazija', 'Šabac', {}],
    ['Iva', 'Savić', 'Tehnička škola', 'Kragujevac', {}],
  ];
  const stu = [];
  for (const [fn, ln, s, c, e] of others) stu.push(await mkStudent(fn, ln, s, c, e));

  // Ana: završene tačke (po dizajnu) + trenutni zadatak
  const done = async (userId, key, daysBack) => {
    const n = nodeRows[key];
    await prisma.progress.create({ data: { userId, nodeId: n.id, status: 'DONE', xpAwarded: n.xp, startedAt: daysAgo(daysBack + 1), completedAt: daysAgo(daysBack) } });
  };
  for (const [k, d] of [['opste:t1', 30], ['opste:t2', 25], ['opste:n1', 20], ['opste:d1', 14], ['volta:v1', 10], ['volta:v2', 6]]) await done(ana.id, k, d);
  await prisma.progress.create({ data: { userId: ana.id, nodeId: N('opste:t3'), status: 'IN_PROGRESS' } });
  await prisma.progress.create({ data: { userId: ana.id, nodeId: N('volta:v3'), status: 'IN_PROGRESS', updatedAt: daysAgo(3) } });

  const first = await prisma.submission.create({
    data: { nodeId: N('opste:t3'), userId: ana.id, kind: 'CODE', language: 'C++', status: 'RETURNED', attempt: 1, reviewerId: mentor.jelena.id, reviewedAt: daysAgo(1), createdAt: daysAgo(1.2), content: '#include <iostream>\nusing namespace std;\nint main(){int n,zbir=0,najveci;cin>>n;for(int i=0;i<n;i++){int x;cin>>x;if(i==0||x>najveci)najveci=x;zbir+=x;}cout<<najveci<<" "<<zbir/n<<endl;}' },
  });
  await prisma.comment.createMany({
    data: [
      { submissionId: first.id, authorId: mentor.jelena.id, body: 'Logika je dobra! Samo si delila dva cela broja, pa je prosek ispao 4 umesto 4.6. Probaj da zbir čuvaš kao double.', createdAt: daysAgo(1) },
      { submissionId: first.id, authorId: ana.id, body: 'Hvala, ispravila sam. Sad prolazi i primer sa n = 1.', createdAt: daysAgo(0.9) },
    ],
  });
  await prisma.submission.create({
    data: { nodeId: N('opste:t3'), userId: ana.id, kind: 'CODE', language: 'C++', status: 'DRAFT', attempt: 2,
      content: '#include <iostream>\nusing namespace std;\n\nint main() {\n    int n;\n    cin >> n;\n    double zbir = 0;\n    int najveci;\n    for (int i = 0; i < n; i++) {\n        int x;\n        cin >> x;\n        if (i == 0 || x > najveci) najveci = x;\n        zbir += x;\n    }\n    // prosek računamo kao double\n    cout << najveci << " " << zbir / n << endl;\n    return 0;\n}\n' },
  });
  await prisma.question.create({
    data: { nodeId: N('opste:t3'), userId: ana.id, body: 'Šta ako su svi brojevi negativni?', answer: 'Zato najveći postavljamo na prvi učitani broj, a ne na nulu.', answeredById: mentor.jelena.id, answeredAt: daysAgo(2), status: 'ANSWERED', createdAt: daysAgo(3) },
  });

  // Rang lista: ostali učenici rešavaju zadatke
  const taskKeys = ['opste:t2', 'opste:t3', 'opste:n2', 'opste:d2', 'opste:t6', 'opste:n4', 'opste:m2', 'opste:e2', 'volta:v3', 'volta:v6', 'volta:v9', 'volta:v11'];
  const counts = [8, 7, 6, 6, 5, 4, 4, 3, 2, 2];
  for (let i = 0; i < stu.length; i++) {
    let sum = 0;
    for (let k = 0; k < counts[i]; k++) {
      const key = taskKeys[k];
      const recent = rnd() < 0.35 + (i % 3) * 0.1;
      const d = recent ? rnd() * 6.5 : rnd() < 0.5 ? 7 + rnd() * 22 : 31 + rnd() * 80;
      const n = nodeRows[key];
      sum += n.xp;
      await prisma.progress.create({ data: { userId: stu[i].id, nodeId: n.id, status: 'DONE', xpAwarded: n.xp, startedAt: daysAgo(d + 0.5), completedAt: daysAgo(d) } });
    }
    await prisma.studentProfile.update({ where: { userId: stu[i].id }, data: { xp: sum + 200 } });
  }

  // Rešenja koja čekaju pregled (mentor Jelena)
  const pend = [
    [stu[1], 'opste:t3', 'CODE', 'C++', '#include <iostream>\nusing namespace std;\nint main(){\n  int n; cin>>n; double s=0; int m=-1000000;\n  for(int i=0;i<n;i++){int x;cin>>x; m=max(m,x); s+=x;}\n  cout<<m<<" "<<s/n;\n}', 2],
    [stu[2], 'opste:t2', 'CODE', 'C++', '#include <iostream>\nusing namespace std;\nint main(){ string ime; cin>>ime; cout<<"Zdravo, "<<ime<<"!"; }', 1],
    [stu[0], 'volta:v6', 'TEXT', null, 'Napravio sam servis u Expressu sa rutama GET /zadaci i POST /zadaci. Podaci se čuvaju u nizu u memoriji. Najteže mi je bilo da vratim ispravan status kod 201.', 1],
  ];
  for (const [u, k, kind, lang, content, attempt] of pend) {
    await prisma.submission.create({ data: { nodeId: N(k), userId: u.id, kind, language: lang, content, status: 'PENDING', attempt, createdAt: daysAgo(0.05 * (attempt + 1)) } });
    await prisma.progress.upsert({ where: { userId_nodeId: { userId: u.id, nodeId: N(k) } }, create: { userId: u.id, nodeId: N(k), status: 'IN_PROGRESS' }, update: {} });
  }
  // otvorena pitanja učenika
  const qs = [
    [stu[3], 'opste:t3', 'Zašto ne mogu da počnem sa najveci = 0?'],
    [stu[4], 'volta:v5', 'Da li JSON mora da ima navodnike oko ključeva?'],
    [stu[5], 'opste:t2', 'Šta znači using namespace std?'],
  ];
  for (const [u, k, body] of qs) await prisma.question.create({ data: { nodeId: N(k), userId: u.id, body, createdAt: daysAgo(rnd() * 2) } });
  await prisma.question.create({ data: { nodeId: N('opste:n2'), userId: stu[6].id, body: 'Neprikladno pitanje (prijavljeno).', reported: true, createdAt: daysAgo(1) } });

  // talenti (Volta)
  await prisma.talent.createMany({
    data: [
      { orgId: org.volta.id, studentId: stu[0].id, mentorId: mentor.jelena.id },
      { orgId: org.volta.id, studentId: stu[3].id, mentorId: mentor.marko.id },
      { orgId: org.volta.id, studentId: stu[4].id, mentorId: mentor.dusan.id },
    ],
  });

  // ===== Prilike =====
  const posts = [
    ['volta', 'jelena', 'PRAKSA', 'Letnja praksa za srednjoškolce', 'Volta Systems prima 6 učenika u embedded tim. Mentori biraju sa rang liste grane Elektronika i iz Volta Akademije, a prijaviti se može svako.', '1–14. jul', 'Kragujevac', 'Prijave do 20. januara', true],
    ['tf', 'ivana', 'OTVORENA_VRATA', 'Dan otvorenih vrata', 'Obilazak laboratorija, predavanje o smerovima i razgovor sa studentima.', '14. februar, 11h', 'Kragujevac', 'Besplatno'],
    ['nimbus', 'luka', 'TAKMICENJE', 'Hakaton za srednjoškolce', '24 sata, timovi od 3–4 člana, tema je pametni grad. Mentori su inženjeri iz firme.', '7–8. mart', 'Novi Sad', 'Prijava tima do 1. marta'],
    ['pixel', 'nikola', 'RADIONICA', 'Od skice do logoa', 'Radionica vizuelnog identiteta. Ponesi svoje skice sa zadatka iz grane Dizajn.', '25. januar, 17h', 'Online', 'Mesta: 30'],
    ['mf', 'sanja', 'KAMP', 'Zimska škola biologije', 'Pet dana predavanja i rada u laboratoriji za učenike 3. i 4. razreda.', '3–7. februar', 'Beograd', 'Smeštaj obezbeđen'],
    ['volta', 'marko', 'RADIONICA', 'Lemljenje za početnike', 'Napravi svoju prvu pločicu. Alat i delovi su obezbeđeni.', '1. februar, 12h', 'Kragujevac', 'Mesta: 16'],
  ];
  for (const [o, m, cat, title, description, dateLabel, place, note, featured] of posts) {
    await prisma.post.create({ data: { orgId: org[o].id, authorId: mentor[m].id, category: cat, title, description, dateLabel, place, note, featured: false, applyUrl: ['PRAKSA', 'KAMP', 'TAKMICENJE', 'RADIONICA'].includes(cat) ? `https://example.com/prijava/${encodeURIComponent(title.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}` : null, status: 'APPROVED', createdAt: daysAgo(rnd() * 20) } });
  }
  await prisma.post.create({ data: { orgId: org.nimbus.id, authorId: mentor.luka.id, category: 'RADIONICA', title: 'Uvod u cloud za srednjoškolce', description: 'Dvočasovna radionica o tome šta je cloud i kako se postavlja prva aplikacija.', dateLabel: '15. mart, 16h', place: 'Online', status: 'PENDING' } });

  console.log('\nSeed gotov. Svi nalozi imaju lozinku: ' + PASSWORD);
  console.log('  admin:    admin@vektor.rs');
  console.log('  firma:    kontakt@volta.primer   (Volta Systems)');
  console.log('  mentor:   jelena.m@volta.primer');
  console.log('  učenik:   ana.n@primer.rs');
  console.log('  pozivnice: /postavi-lozinku/seed-invite-katarina i /postavi-lozinku/seed-invite-ekonomski-fakultet\n');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

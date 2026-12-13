# Baza podataka

PostgreSQL, Prisma šema u [`server/prisma/schema.prisma`](../server/prisma/schema.prisma) je izvor istine.
Primena: `npx prisma db push`.

## Dijagram

```mermaid
erDiagram
  Organization ||--o{ User : ""
  Organization ||--o| Tree : "privatno"
  Organization ||--o{ Branch : ""
  Organization ||--o{ Node : ""
  Organization ||--o{ Post : ""
  Organization ||--o{ Talent : ""
  Organization ||--o{ ChangeRequest : ""
  User ||--o| StudentProfile : ""
  User ||--o{ MentorBranch : ""
  User ||--o{ TreeMembership : ""
  User ||--o{ Progress : ""
  User ||--o{ Submission : ""
  User ||--o{ Question : ""
  User ||--o{ Notification : ""
  User ||--o{ SavedPost : ""
  Tree ||--o{ Branch : ""
  Tree ||--o{ Node : ""
  Tree ||--o{ TreeMembership : ""
  Branch ||--o{ Branch : "parentId"
  Branch ||--o{ Node : ""
  Branch ||--o{ MentorBranch : ""
  Node ||--o{ Node : "parentId"
  Node ||--o{ Progress : ""
  Node ||--o{ Submission : ""
  Node ||--o{ Question : ""
  Node ||--o{ ChangeRequest : ""
  Submission ||--o{ Comment : ""
  Post ||--o{ SavedPost : ""
```

## Modeli

| Model | Opis |
|---|---|
| `User` | Nalog: `ORG`, `MENTOR` ili `STUDENT`. `status` je `ACTIVE` ili `INVITED` (pozvan, bez lozinke). Admin ne postoji u bazi |
| `StudentProfile` | Škola, razred, grad, telefon, `shareContact`, interesovanja, `xp`, `streak` |
| `Organization` | Firma ili fakultet: `allowPrivateTree`, `postsNeedApproval`, `treeNeedsApproval` |
| `Tree` | `GENERAL` (jedno za sve) ili `PRIVATE` (jedno po organizaciji); `entryMode` `ALL`/`CODE` + `joinCode` |
| `Branch` | Grana ili podgrana; `orgId` označava glavnu granu organizacije u opštem stablu |
| `MentorBranch` | Na kojim granama mentor sme da dodaje tačke |
| `TreeMembership` | Učenik je član stabla |
| `Node` | Tačka: `START`, `LESSON`, `TASK`, `GOAL`. `parentId` (više dece), `x` 0..1000, `y` 0..700, `config` (JSON) |
| `Progress` | Napredak učenika po tački: `xpAwarded`, `hintsUsed[]` |
| `Submission` | Predaja: `DRAFT`, `PENDING`, `APPROVED`, `RETURNED`; `attempt`, `xpAwarded` |
| `Comment` | Komentar mentora/učenika na predaju |
| `Question` | Pitanje na tački: `OPEN`, `ANSWERED`, `HIDDEN`, `reported` |
| `Post` | Objava u Prilikama; `PENDING`/`APPROVED`/`REJECTED` |
| `SavedPost` | Učenik sačuvao objavu |
| `Talent` | Učenik koga je mentor zabeležio za organizaciju (jedinstveno po `orgId + studentId`) |
| `Notification` | Obaveštenja unutar aplikacije |
| `ChangeRequest` | Zahtev mentora za `EDIT`/`DELETE` tačke na opštem stablu, `cascade`, `payload` |

## `Node.config` (JSON)

| Tip | Polja |
|---|---|
| Zadatak | `kinds` (`CODE`/`TEXT`/`FILE`), `criteria`, `sample`, `hints: [{ text, cost }]` |
| Lekcija | `quiz` |

## Pravila brisanja

- Brisanje organizacije briše njeno stablo, grane, objave, talente i zahteve (`onDelete: Cascade`).
- Brisanje tačke obrađuje server (`removeNode`): spajanje okolnih tačaka ili kaskadno brisanje potomaka.
- Brisanje autora ne briše tačke (`authorId` postaje `null`).

// Built-in songs, in the same plain-text format the app's Add song box takes.
// Tab tokens: string + fret (e = high e, E = low E). "." holds the last note.
// h / p / s in front = hammer-on, pull-off, slide.
const BUILTIN = [
`title: Old Joe Clark
shapes: G
capo: 2
time: 4/4
tempo: 110
about: Traditional, A mixolydian. The F natural on the D string is the note that gives it its sound.

[A part x2]
chords: G | G | G | D
chords: G | G | D | G
tab: B3 . e0 . e1 . e0 . | B3 . B1 . B0 . B0 B1 | B3 . e0 . e1 . e0 . | B3 . . B3 B3 . . .
tab: B3 . e0 . e1 . e0 . | B3 e0 B3 B1 B0 . . . | G0 . B0 . G2 . D3 . | G0 . . G0 G0 . . .

[B part x2]
chords: G | G | G | F
chords: G | G | D | G
tab: G0 . . G0 G0 . . . | B3 . B1 . B0 . . . | G0 . G0 G0 D3 . G0 . | D0 . . D0 D0 . . .
tab: G0 . . G0 G0 . . . | B3 . B1 . B0 . . . | G0 . B0 . G2 . D3 . | G0 . . G0 G0 . . .
last: G0 . . G0 G0 . . .`,

`title: Red Haired Boy
shapes: G
capo: 2
time: 4/4
tempo: 105
about: Traditional, A mixolydian. Also called The Little Beggarman. Steady alternate picking all the way through.
pickup: . . . . . . D3 D2

[A part x2]
chords: G | G C | G | F
chords: G | G C | G D | G
tab: D0 . G0 . G0 G2 B0 B1 | B3 e0 B3 B0 B1 . B0 B1 | B3 B1 B0 G2 G0 G2 B0 G0 | G2 G0 D0 D2 D3 . D3 D2
tab: D0 . G0 D3 G0 G2 B0 B1 | B3 e0 B3 B0 B1 . B0 B1 | B3 . e3 e3 e1 e0 B3 B1 | B0 . G0 . G0 . D3 D2
last: B0 . G0 . G0 . B3 e0

[B part x2]
chords: F | F C | G | F
chords: G | G C | G D | G
tab: e1 . B3 e0 e1 . B3 e0 | e1 e0 B3 B0 B1 . B0 B1 | B3 B1 B0 G2 G0 G2 B0 G0 | G2 G0 D0 D2 D3 . D3 D2
tab: D0 . G0 D3 G0 G2 B0 B1 | B3 e0 B3 B0 B1 . B0 B1 | B3 . e3 e3 e1 e0 B3 B1 | B0 . G0 . G0 . B3 e0
last: B0 . G0 . G0 . D3 D2`,

`title: Big Sciota
shapes: G
capo: 0
time: 4/4
tempo: 95
about: Traditional, from West Virginia fiddling. Jams differ on the B part chords, and some swap the C and the Em.
pickup: . . . . . D0 D2 D4

[A part x2]
chords: G D | G D | G D | G
chords: G | C | D | G
tab: G0 D4 G0 B0 G2 G0 G2 B1 | B0 G2 G0 B0 G2 G0 D2 D4 | G0 D4 G0 B0 G2 G0 G2 B1 | B0 . B1 B0 . D0 D2 D4
tab: G0 D4 G0 G2 B0 B1 B3 e3 | e0 . e3 e0 . . e3 e0 | e2 e0 B3 B0 B1 B0 G2 D4 | G0 . G2 G0 . D0 D2 D4
last: G0 . G2 G0 . . e0 e2

[B part x2]
chords: G | D | D | C
chords: Em | Em | D | G
tab: e3 e2 e3 e5 e7 e5 e2 e0 | e2 e5 . e7 e5 . e2 e3 | e5 e7 e5 e3 e2 e0 B3 e2 | B3 e0 . e2 e0 . e0 e2
tab: e3 e2 e0 B3 e0 B3 B0 G2 | e0 . e3 e0 . . e0 e3 | e2 e0 B3 B0 B1 B0 G2 G0 | G0 . G2 G0 . . e0 e2
last: G0 . G2 G0 . D0 D2 D4`,

`title: Cripple Creek
shapes: G
capo: 2
time: 4/4
tempo: 110
about: Traditional. Short four-bar parts, so it comes around fast.

[A part x2]
chords: G | C G | G | D G
tab: e3 . e3 e3 e0 B3 B0 G0 | B1 B3 e0 B1 B3 . B3 . | G2 B0 B3 . B0 G2 G0 D2 | D0 D2 G0 G2 G0 . . .

[B part x2]
chords: G | G | G | D G
tab: B0 . G0 B0 G2 G0 D2 G0 | B0 G2 G0 D2 D0 . G0 G2 | B0 . G0 B0 G2 G0 D2 G0 | D0 . D2 D4 G0 . . .`,

`title: Ashokan Farewell
shapes: C
capo: 2
time: 3/4
tempo: 84
about: Jay Ungar, 1982. The melody is under copyright, so the tab shown is a backup part. You can add your own melody tab with Edit song.

[A part x1]
chords: C | C7 | F | Dm
chords: C | Am | Dm | G7
chords: C | C7 | F | Dm
chords: C | Am | G7 | C

[B part x1]
chords: C | C | F | C
chords: Am | F | G7 | G7
chords: C | Bb | F | C
chords: C | Am | G7 | C`,

`title: Old Home Place
shapes: G
capo: 3
time: 4/4
tempo: 112
about: Dean Webb and Mitch Jayne of The Dillards. In B flat, the J.D. Crowe key. The Dillards did it in A. Melody is under copyright, so the tab shown is a backup part.

[Verse x2]
chords: G | B7 | C | G
chords: G | G | D | D
chords: G | B7 | C | G
chords: G | D | G | G

[Chorus x1]
chords: D | D | G | G
chords: A7 | A7 | D | D
chords: G | B7 | C | G
chords: G | D | G | G`,

`title: I'll Fly Away
shapes: G
capo: 0
time: 4/4
tempo: 90
about: Albert E. Brumley. Verse and chorus share the same chords. Melody is under copyright, so the tab shown is a backup part.

[Verse x1]
chords: G | G | G | G
chords: C | C | G | G
chords: G | G | G | G
chords: G | D | G | G

[Chorus x1]
chords: G | G | G | G
chords: C | C | G | G
chords: G | G | G | G
chords: G | D | G | G`
];

// Firebase configuration for the worldwide leaderboard (project: sudoku-world-e6a6b-25bc5).
//
// If you ever put the YOUR_… placeholders back, the leaderboard switches itself off and Sudoku
// behaves exactly as before (local scoreboard only). See README.md → "Firebase setup".
//
// These values are NOT secrets: Firebase web config is meant to be public. What protects
// your data is firestore.rules (+ App Check), not hiding this file.
// See firebase-config.example.js for a filled-in example.
//
// The leaderboard uses Cloud Firestore + Anonymous Auth only — there is deliberately no
// databaseURL here (no Realtime Database).

export const firebaseConfig = {
  apiKey:            'AIzaSyBE8ImMz9kWg8cQyLCEFchXBfYFY952PTY',
  authDomain:        'sudoku-world-e6a6b-25bc5.firebaseapp.com',
  projectId:         'sudoku-world-e6a6b-25bc5',
  storageBucket:     'sudoku-world-e6a6b-25bc5.firebasestorage.app',
  messagingSenderId: '182526838112',
  appId:             '1:182526838112:web:863ece5f9d4a4819390a05',
};

// Optional but recommended: reCAPTCHA v3 site key for Firebase App Check ('' = App Check off).
export const appCheckSiteKey = '';

// Weekly leaderboards + daily visitor count. They need the version of firestore.rules that knows them
// (published on 2026-12-23). Set to false to switch them off.
export const onlineExtras = true;

// Phone notifications ("someone beat you"): the public halves of the two keys used by scripts/beaten.mjs. The private halves are only in
// the GitHub secret PUSH_KEY. They need the version of firestore.rules that knows push/{uid}; until then the bell stays hidden.
export const pushKeys = {
  sign: 'BEyVS-9yEtMcbE17143rMYByZ81jZOFAUKY9Jge7Ks06j6YxJqDTIDs6gTmK0G-UiHtfDLXkpMLHmNnqYM5hX_E',
  seal: 'BDRrh8o5gvKqf_gr_z9FqnvkAD1AZ4jrD9HyVhH4xbFt2iqrwefX9E7V-tl9ldBrUdTMil_6EgtRmCKLbSJMISg',
};

#!/usr/bin/env node
/* global process, console */
// Règle le mot de passe de l'éditeur d'un template réservé (« private » dans theme.json).
//   node scripts/mot-de-passe.mjs <template>      (par exemple : node scripts/mot-de-passe.mjs sonar)
// Le mot de passe est tapé deux fois, sans s'afficher. Seule son empreinte (scrypt, sel aléatoire) est écrite dans
// themes/<template>/password.json : le mot de passe n'est enregistré nulle part. Le serveur lit ce fichier au démarrage
// (server/main.ts, « accès réservé ») ; il n'est jamais copié dans dist/, donc jamais servi. Changer le mot de passe
// ferme toutes les sessions ouvertes à la mise en ligne suivante.

import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIN = 12;
const PARAMS = { N: 2 ** 17, r: 8, p: 1 };

const id = process.argv[2] ?? "";
if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(id) || !existsSync(path.join(ROOT, "themes", id, "theme.json"))) {
  console.error("Usage : node scripts/mot-de-passe.mjs <template>   (dossier existant dans themes/, par exemple sonar)");
  process.exit(1);
}
if (!process.stdin.isTTY) {
  console.error("À lancer dans un Terminal (le mot de passe se tape au clavier).");
  process.exit(1);
}

/** Lit une ligne au clavier sans l'afficher. */
function ask(question) {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          process.stdout.write("\nAnnulé.\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else if (ch >= " ") value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const first = (await ask(`Nouveau mot de passe de l'éditeur ${id} (${MIN} caractères au moins, rien ne s'affiche) : `)).normalize("NFC");
if (first.length < MIN) {
  console.error(`Trop court : ${MIN} caractères au moins (4 ou 5 mots au hasard, c'est l'idéal). Rien n'a été changé.`);
  process.exit(1);
}
const second = (await ask("Encore une fois : ")).normalize("NFC");
if (first !== second) {
  console.error("Les deux saisies sont différentes. Rien n'a été changé.");
  process.exit(1);
}

const salt = randomBytes(16);
const hash = scryptSync(first, salt, 32, { ...PARAMS, maxmem: 256 * 1024 * 1024 });
const file = path.join(ROOT, "themes", id, "password.json");
writeFileSync(file, `${JSON.stringify({ algo: "scrypt", ...PARAMS, salt: salt.toString("base64"), hash: hash.toString("base64") }, null, 2)}\n`);
console.log(`C'est fait : empreinte écrite dans themes/${id}/password.json (le mot de passe n'est enregistré nulle part).`);
console.log("Il reste à mettre en ligne l'appli : dites-le à Claude.");

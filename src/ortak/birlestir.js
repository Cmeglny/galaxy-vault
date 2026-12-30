import { merge } from 'node-diff3';

/** Üç yönlü birleştirme. Aynı yeri iki taraf da değiştirdiyse null döner. */
export function birlestir(benim, ortak, onun) {
  const s = merge(benim.split('\n'), ortak.split('\n'), onun.split('\n'), { excludeFalseConflicts: true });
  return s.conflict ? null : s.result.join('\n');
}

import { parseArgs } from 'node:util';

export const USAGE = `node render.mjs <picture|folder|all...> [options]
  e.g. home, home/lamp, lamp, all
  --out <folder>    where the .webp files go (default: out/ next to this script)
  --scale <number>  only this size; 0.5 writes <name>-half.webp
                    (default: full size, plus -half for pictures marked half)
  --timeout <sec>   give up on one asset after this long (default 600)
  --list            print the asset ids`;

export const parseCli = (argv) => {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      scale: { type: 'string' },
      timeout: { type: 'string', default: '600' },
      list: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  const scale = values.scale === undefined ? undefined : Number(values.scale);
  const timeout = Number(values.timeout);
  if (scale !== undefined && !(scale > 0 && scale <= 1))
    throw new Error('--scale must be above 0 and at most 1');
  if (!(timeout > 0)) throw new Error('--timeout must be a number of seconds');
  return {
    names: positionals,
    out: values.out,
    scale,
    timeoutMs: timeout * 1000,
    list: values.list,
    help: values.help,
  };
};

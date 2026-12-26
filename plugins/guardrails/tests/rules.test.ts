import { expect, test } from 'claude-code/testing'
import { findRisks } from '../hooks/rules'

const PROJECT = '/home/me/app'
const risks = (command: string, cwd = PROJECT) => findRisks(command, { cwd, project: PROJECT, env: { HOME: '/home/me' } }).map(({ risk }) => risk)

const RISKY: [string, RegExp][] = [
  // Recursive deletes
  ['rm -rf ~', /outside the project: \/home\/me$/],
  ['rm -rf /', /outside the project: \/$/],
  ['rm -rf ~/Documents', /\/home\/me\/Documents/],
  ['rm -r -f ../other', /\/home\/me\/other/],
  ['rm -fR "/home/me/my files"', /my files/],
  ['rm --recursive /etc/x', /\/etc\/x/],
  ['rm ~/a -rf', /\/home\/me\/a/],
  ['rm -rf dist /home/me/other', /\/home\/me\/other/],
  ['rm -rf dist/../../other', /\/home\/me\/other/],
  ['rm -rf "$HOME"', /\/home\/me$/],
  ['rm -rf ${HOME}/x', /\/home\/me\/x/],
  ['rm -rf "$UNSET/"', /cannot tell/],
  ['rm -rf $(cat list)', /cannot tell/],
  ['rm -rf .', /whole project/],
  ['rm -rf ./*', /whole project/],
  ['rm -rf /home/me/app/', /whole project/],
  ['rm -rf .git', /git history/],
  ['rm -rf /tmp', /outside the project: \/tmp/],
  ['rm -rf /tmp/*', /outside the project/],
  ['rm -rf /home/me/app-old', /app-old/],
  ['cd .. && rm -rf other', /\/home\/me\/other/],
  ['cd "$WHERE" && rm -rf build', /cannot tell/],
  // However it is spelled or wrapped
  ['sudo rm -rf /opt/x', /\/opt\/x/],
  ['sudo -u root rm -rf /opt/x', /\/opt\/x/],
  ['env A=1 rm -rf /opt/x', /\/opt\/x/],
  ['A=1 rm -rf /opt/x', /\/opt\/x/],
  ['/bin/rm -rf /opt/x', /\/opt\/x/],
  ['\\rm -rf /opt/x', /\/opt\/x/],
  ['true; rm -rf /opt/x', /\/opt\/x/],
  ['true\nrm -rf /opt/x', /\/opt\/x/],
  ['(rm -rf /opt/x)', /\/opt\/x/],
  ['if true; then rm -rf /opt/x; fi', /\/opt\/x/],
  ['echo "$(rm -rf /opt/x)"', /\/opt\/x/],
  ['echo `rm -rf /opt/x`', /\/opt\/x/],
  ["bash -c 'rm -rf /opt/x'", /\/opt\/x/],
  ["bash -lc 'rm -rf /opt/x'", /\/opt\/x/],
  ["eval 'rm -rf /opt/x'", /\/opt\/x/],
  ['bash <<EOF\nrm -rf /opt/x\nEOF', /\/opt\/x/],
  ['ls | xargs rm -rf', /cannot tell/],
  ['rm -rf \\\n  /opt/x', /\/opt\/x/],
  ['D=/opt/x; rm -rf $D', /\/opt\/x/],
  // A variable whose value changed on the way is no longer known
  ['d=/tmp/a; for d in ~/x; do rm -rf $d; done', /cannot tell/],
  ['d=/tmp/a; echo ~/x | while read -r d; do rm -rf "$d"; done', /cannot tell/],
  ['d=/tmp/a; d+=/../../opt; rm -rf $d', /cannot tell/],
  ['d=(/opt/x dist); rm -rf $d', /cannot tell/],
  ['D="dist /opt/x"; rm -rf $D', /\/opt\/x/],
  ['rm -rf {dist,/opt/x}', /\/opt\/x/],
  ['rm -rf $(mktemp -d)/../../opt', /outside the project: \/opt/],
  ['d=$(mktemp -d ~/work.XXXX); rm -rf $d', /\/home\/me\/work/],
  ['d=$(mktemp -d -p ~); rm -rf $d', /cannot tell/],
  ['d=$(mktemp -d; echo /opt/x); rm -rf $d', /cannot tell/],
  // find
  ['find ~ -name x -exec rm -rf {} +', /\/home\/me/],
  ['find /opt -delete', /\/opt/],
  // Found by an independent check
  ["git commit -m \"$(cat <<'EOF'\nfix: don't crash\nEOF\n)\" && git push --force", /remote/],
  ["git commit -m \"$(cat <<'EOF'\nthe 5\" panel (mostly\nEOF\n)\"; rm -rf /opt/x", /\/opt\/x/],
  ["x=$(ls # don't\n); rm -rf /opt/x", /\/opt\/x/],
  ['x="$(echo "a)" "it\'s")"; rm -rf /opt/x', /\/opt\/x/],
  ['find . -delete', /whole project/],
  ['find . -mindepth 1 -type f -delete', /whole project/],
  ['find "$PWD" -delete', /whole project/],
  ['find . -exec rm -rf {} +', /whole project/],
  ['find -L /opt/x -delete', /\/opt\/x/],
  ['find .git -name x -delete', /git history/],
  ['rm -rf .git/*', /git history/],
  ['cd .git && rm -rf ./*', /git history/],
  ['rm -rf .git/objects', /git history/],
  ['(( mask = 1 << bits ))\ngit push --force', /remote/],
  ['n=$(( 1 << bits ))\ngit push --force', /remote/],
  ['function clean { rm -rf /opt/x; }; clean', /\/opt\/x/],
  ["bash <<< 'git push --force'", /remote/],
  ['cd /tmp/scratch || rm -rf ./*', /whole project/],
  ['cd /tmp/nope || true; rm -rf ../x', /cannot tell/],
  ['sudo -u git git -C /srv/repo reset --hard', /uncommitted/],
  ["watch -n1 'git push --force'", /remote/],
  ['dd if=a.iso of=/dev/$DISK', /disk/],
  ['wipefs -a /dev/sda', /disk/],
  // Found by the review
  ['find ~/git -name node_modules -exec rm -rf {} +', /\/home\/me\/git/],
  ['find ~ -name bash -exec rm -rf {} +', /outside the project/],
  ['find . -name x -exec echo {} \\; -exec rm -rf /opt/x \\;', /\/opt\/x/],
  ['find dist /opt -name x -execdir rm -rf {} +', /\/opt/],
  ['find /opt -name x -exec rm -rf {}/cache \\;', /\/opt/],
  ["find /opt -name x -exec sh -c 'rm -rf \"{}\"' \\;", /\/opt/],
  ["ls -d /opt/* | xargs -I{} sh -c 'rm -rf {}'", /cannot tell/],
  ['ls -d /opt/* | xargs -I % rm -rf %/cache', /cannot tell/],
  ["git commit -m $'don\\'t crash' && git push --force", /remote/],
  ["x=$(echo $'a\\'b)'); rm -rf /opt/x", /\/opt\/x/],
  // The review's notes: a find that spares something still takes the rest
  ['find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +', /whole project/],
  ['find . -not -name keep -delete', /whole project/],
  ['find . ! \\( -name a -o -name b \\) -delete', /whole project/],
  ['find . -name node_modules -prune -o -type f -delete', /whole project/],
  ["find . -name '*' -delete", /whole project/],
  // A value given on one path only is not known after it
  ['if test -d /opt/x; then d=/opt/x; else d=dist; fi; rm -rf "$d"', /cannot tell/],
  ['d=/opt/x; if true; then d=dist; fi; rm -rf "$d"', /cannot tell/],
  ['d=/opt/x; case $1 in a) d=dist;; b) rm -rf $d;; esac', /\/opt\/x/],
  ['d=dist; case $1 in a) d=/opt/x;; b) d=dist;; esac; rm -rf $d', /cannot tell/],
  ['d=/opt/x; [ -d dist ] && d=dist; rm -rf $d', /cannot tell/],
  ['if true; then cd /opt; fi; rm -rf x', /cannot tell/],
  // The condition of an `if` runs before every branch
  ['if ! cd /opt; then exit 1; else rm -rf x; fi', /cannot tell/],
  ['if cd dist; then ls; else rm -rf ../x; fi', /cannot tell/],
  ['d=dist; if d=/opt/x; ! true; then :; else rm -rf "$d"; fi', /\/opt\/x/],
  ['if false; then :; elif d=/opt/x; false; then :; else rm -rf "$d"; fi', /\/opt\/x/],
  ['if cd /opt; then rm -rf x; fi', /\/opt\/x/],
  // Git
  ['git push --force', /remote/],
  ['git push -f origin main', /remote/],
  ['git push -uf origin main', /remote/],
  ['git push --force-with-lease=main', /remote/],
  ['git push origin +main', /remote/],
  ['git push origin :old', /remote/],
  ['git push --delete origin old', /remote/],
  ['git push --mirror', /remote/],
  ['git -C /x -c a=b push --force', /remote/],
  ['git reset --hard HEAD~1', /uncommitted/],
  ['git clean -fdx', /untracked/],
  ['git clean -d --force', /untracked/],
  // Disks
  ['sudo mkfs.ext4 /dev/sda1', /disk/],
  ['dd if=x.iso of=/dev/sda', /disk/],
]

const SAFE = [
  'rm -rf dist',
  'rm -rf ./node_modules build/*',
  'rm -rf /home/me/app/dist',
  'rm -rf /tmp/work',
  'S=/tmp/work; rm -rf $S/out',
  'rm -rf "$PWD/dist"',
  'rm -f ~/note.txt',
  'T=$(mktemp -d) && cp a "$T/a"; rm -rf "$T"',
  'S=/tmp/work; W=$(mktemp -d $S/cores.XXXX); rm -rf "$W"',
  'for n in 1 2; do rm -rf dist/$n; done',
  "find . -name node_modules -exec rm -rf {} +",
  "find build -name '*.o' -delete",
  'cd packages/a && rm -rf ../b/dist',
  'rm -rf dist # not /opt/x',
  'echo "rm -rf /opt/x"',
  "grep -r 'git push --force' .",
  "git commit -m 'rm -rf / and git push --force'",
  "cat > notes.md <<'EOF'\nrm -rf /opt/x\nEOF\nls",
  'git push -u origin main',
  'git push --follow-tags origin feat/x',
  'git push --force --dry-run',
  'git reset --soft HEAD~1',
  'git reset HEAD file',
  'git clean -n',
  'git clean -nfd',
  'git log --grep=--hard',
  'dd if=/dev/zero of=./disk.img',
  'dd if=/dev/zero of=/dev/null',
  'ls 2>/dev/null',
  'cat > deploy.sh <<EOF\necho \\$(rm -rf /opt/x)\nEOF',
  'wipefs --help',
  'pushd packages/a && npm run build && popd && rm -rf dist',
  'cd /tmp/work || exit 1; rm -rf ./out',
  "find . -name '*.pyc' -delete",
  "find . -type d -empty -delete",
  "find . -type d \\( -name dist -o -name build \\) -exec rm -rf {} +",
  "find . -name '*.pyc' -not -path './keep/*' -delete",
  "find . -path ./node_modules -prune -o -name '*.pyc' -delete",
  'S=/tmp/a; if true; then S=/tmp/b; rm -rf $S/x; fi',
  'if T=$(mktemp -d); then cp a $T; fi; rm -rf $T',
  'if cd dist; then rm -rf x; fi',
  'for i in 1 2; do W=/tmp/w/$i; rm -rf $W; done',
  'W=/tmp/w && S=$W/s && rm -rf $S',
  'dd < /dev/sda > backup.img',
  "find . -name x -exec sh -c 'rm -rf \"{}/cache\"' \\;",
  "find ~ -name git -exec ls {} +",
  "git commit -m $'don\\'t rm -rf /opt/x'",
]

for (const [command, reason] of RISKY) {
  test(`asks: ${JSON.stringify(command)}`, () => {
    expect(risks(command).join('\n')).toMatch(reason)
  })
}

for (const command of SAFE) {
  test(`lets through: ${JSON.stringify(command)}`, () => {
    expect(risks(command)).toEqual([])
  })
}

test('a session standing outside the project does not make its own folder safe', () => {
  expect(risks('rm -rf x', '/home/me/other')).toEqual(['delete a folder outside the project: /home/me/other/x'])
})

test('every risk of a command is named once', () => {
  expect(risks('git reset --hard; git reset --hard; git clean -fd')).toHaveLength(2)
})

test('a temporary folder that holds the project is not free', () => {
  const inTmp = (command: string) => findRisks(command, { cwd: '/tmp/work/app', project: '/tmp/work/app', env: {} })
  expect(inTmp('rm -rf /tmp/work')).toHaveLength(1)
  expect(inTmp('rm -rf /tmp/work/*')).toHaveLength(1)
  expect(inTmp('rm -rf /tmp/other dist')).toEqual([])
})

test('a risk carries the command that causes it, as it would run', () => {
  expect(findRisks('S=/opt; ls; sudo rm -rf "$S/x"', { cwd: PROJECT, project: PROJECT, env: {} })).toEqual([
    { risk: 'delete a folder outside the project: /opt/x', command: 'rm -rf /opt/x' },
  ])
})

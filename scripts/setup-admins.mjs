import {passwordHash} from '../app/auth.js';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.env.DATA_DIR||'.local';
const tty=Boolean(process.stdin.isTTY);
if(tty){process.stdout.write('Temporary password for both initial admins (hidden): ');process.stdin.setRawMode(true);}
process.stdin.setEncoding('utf8');
let value='';
for await(const chunk of process.stdin){
  let done=false;
  for(const c of chunk){if(c==='\u0003'){if(tty)process.stdin.setRawMode(false);process.exit(1);}if(c==='\n'||c==='\r'){done=true;break;}if(c==='\u007f'||c==='\b')value=value.slice(0,-1);else value+=c;}
  if(done)break;
}
if(tty){process.stdin.setRawMode(false);process.stdout.write('\n');}
if(value.length<12||value.length>128)throw Error('Use a temporary password of 12–128 characters.');
mkdirSync(dir,{recursive:true,mode:0o700});
writeFileSync(join(dir,'bootstrap-verifier'),await passwordHash(value),{mode:0o600,flag:'wx'});
console.log('Admin bootstrap saved.');

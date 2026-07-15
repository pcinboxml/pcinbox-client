const fs = require('fs');
const path = require('path');

const targetDir = path.join(__dirname, 'src');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    const dirPath = path.join(dir, f);
    const isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

const SEARCH_TEXT = 'process.env.NEXT_PUBLIC_NODE_ENV === "local"';
const REPLACE_TEXT = '(process.env.NEXT_PUBLIC_NODE_ENV === "local" || process.env.NEXT_PUBLIC_NODE_ENV === "qa")';

let count = 0;

walkDir(targetDir, function(filePath) {
  if (filePath.endsWith('.ts') || filePath.endsWith('.tsx')) {
    if (filePath.includes('getSiteUrl.ts') || filePath.includes('env.ts')) {
      return;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    if (content.includes(SEARCH_TEXT)) {
      const newContent = content.split(SEARCH_TEXT).join(REPLACE_TEXT);
      fs.writeFileSync(filePath, newContent, 'utf8');
      console.log(`Updated ${filePath}`);
      count++;
    }
  }
});

console.log(`Updated ${count} files.`);

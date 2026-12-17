// 生成 /media-manifest.json —— Service Worker 没法枚举服务器上的文件，
// 想「后台把项目图全缓存下来」就必须先有一份清单。
// 每次 build 前跑（package.json 的 build 脚本已经串好），新增图片不用手工维护。
import { readdir, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const publicDir = join(root, 'public')
const mediaDir = join(publicDir, 'media')

// 只收图片：视频动辄好几 MB，全缓存会撑爆手机存储，一律走网络
const IMAGE_RE = /\.(?:jpe?g|png|webp|avif|gif)$/i

async function walk(dir) {
  const found = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...(await walk(full)))
    else if (IMAGE_RE.test(entry.name)) found.push(full)
  }
  return found
}

const files = await walk(mediaDir)
const urls = files
  .map((f) => '/' + relative(publicDir, f).split('\\').join('/'))
  .sort()

await writeFile(join(publicDir, 'media-manifest.json'), `${JSON.stringify(urls)}\n`)
console.log(`[media-manifest] 已写入 ${urls.length} 张图片路径`)

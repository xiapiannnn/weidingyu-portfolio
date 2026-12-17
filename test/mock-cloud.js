// 测试替身：替换 src/lib/cloud.js，把每次 insert 记下来而不真的联网
export const inserts = []

export const cloud = {
  database: {
    from(table) {
      return {
        insert(payload) {
          inserts.push({ table, payload })
          return Promise.resolve({ error: null, data: null })
        },
      }
    },
  },
}

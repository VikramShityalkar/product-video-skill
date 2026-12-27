const { capture } = require(process.env.PRODUCT_VIDEO_LIB)
capture({
  dir: __dirname, base: 'file:///' + __dirname.replace(/\\/g, '/'),
  sessions: {
    reception: async (x) => {
      const p = x.page, name = p.getByLabel('Customer', { exact: true }), book = p.getByRole('button', { name: 'Book' })
      await x.go('/app.html')
      await name.fill('Asha Rao')
      await x.shot('r2', 0, { hl: [name, book], cam: p.locator('#form'), cur: book, click: true })
      await book.click(); await x.must('Today: 3 appointments')
      const row = p.locator('tbody tr').last()
      await x.shot('r2', 1, { hl: row, cam: p.locator('#day'), cur: row, call: '3 appointments today' })
    },
  },
})

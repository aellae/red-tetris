import { expect, fallingPiece, lose, start, test } from './game.ts'

test('the first player is host, and the others wait', async ({ join }) => {
  const duck = await join('duck')
  await expect(duck.getByText('duck (host) (you)')).toBeVisible()
  const pig = await join('pig')
  await expect(pig.getByText('Waiting for duck to start')).toBeVisible()
  await expect(pig.getByRole('button', { name: 'Start' })).toHaveCount(0)
  await expect(duck.getByRole('list', { name: 'Players' })).toContainText('pig')

  await start('classic', duck, pig)
  // Both get the same piece in the same place.
  const [first, second] = [await fallingPiece(duck), await fallingPiece(pig)]
  expect(first.x).toBe(second.x)
})

test('a taken name is refused until it is free again', async ({ join }) => {
  const duck = await join('duck')
  await expect(duck.getByText('duck (host) (you)')).toBeVisible()
  const other = await join('duck')
  await expect(other.getByRole('alert')).toContainText('already has that name')
  await duck.close()
  await expect(async () => {
    await other.getByRole('button', { name: 'Try again' }).click({ timeout: 1000 })
    await expect(other.getByText('duck (host) (you)')).toBeVisible({ timeout: 1000 })
  }).toPass()
})

test('nobody can join a running game, but they join by themselves when it ends', async ({ join }) => {
  const duck = await join('duck')
  await start('classic', duck)
  const cat = await join('cat')
  await expect(cat.getByRole('alert')).toContainText('A game is running')
  await expect(cat.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await lose(duck)
  await expect(cat.getByText('Waiting for duck to start')).toBeVisible()
})

test('the host role passes on, before and during a game', async ({ join }) => {
  const duck = await join('duck')
  await expect(duck.getByText('duck (host) (you)')).toBeVisible()
  const pig = await join('pig')
  await expect(pig.getByText('Waiting for duck')).toBeVisible()
  const cat = await join('cat')
  await expect(cat.getByText('Waiting for duck')).toBeVisible()
  const cow = await join('cow')
  await expect(cow.getByText('Waiting for duck')).toBeVisible()

  await duck.close()
  await expect(pig.getByRole('button', { name: 'Start' })).toBeVisible()
  await start('classic', pig, cat, cow)

  await pig.close()
  await expect(cat.getByText('cat (host) (you)')).toBeVisible()
  await expect(cat.getByText('Mode: Classic')).toBeVisible()
  await lose(cow)
  await expect(cat.getByText('cat wins!')).toBeVisible()
  await start('classic', cat, cow)
})

test('leaving the page leaves the room, and the Back button returns to it', async ({ join }) => {
  const duck = await join('duck')
  await expect(duck.getByText('duck (host) (you)')).toBeVisible()
  const pig = await join('pig')
  const players = duck.getByRole('list', { name: 'Players' })
  await expect(players).toContainText('pig')
  await pig.goto('/')
  await expect(pig.getByRole('button', { name: 'Join', exact: true })).toBeVisible()
  await expect(players).not.toContainText('pig')
  await pig.goBack()
  await expect(pig.getByText('Waiting for duck to start')).toBeVisible()
  await expect(players).toContainText('pig')
})

test('the Home button leaves a running game, and the opponent wins', async ({ join }) => {
  const duck = await join('duck')
  await expect(duck.getByText('duck (host) (you)')).toBeVisible()
  const pig = await join('pig')
  await expect(pig.getByText('Waiting for duck to start')).toBeVisible()
  await start('classic', duck, pig)
  await duck.getByRole('link', { name: 'Home' }).click()
  await expect(duck).toHaveURL('/')
  await expect(duck.getByRole('button', { name: 'Join', exact: true })).toBeVisible()
  await expect(pig.getByText('pig wins!')).toBeVisible()
  await expect(pig.getByText('pig (host) (you)')).toBeVisible()
})

test('the page connects by WebSocket only, never over HTTP first', async ({ join }) => {
  // Leaving while switching from HTTP to WebSocket used to leave a ghost in the room.
  const page = await join('duck')
  await expect(page.getByText('duck (host) (you)')).toBeVisible()
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await page.reload()
  await expect(page.getByText('duck (host) (you)')).toBeVisible()
  expect(requests.length).toBeGreaterThan(0)
  expect(requests.filter((url) => url.includes('transport=polling'))).toEqual([])
})

test('the form on the home page joins a room, next to someone who typed the URL', async ({
  join,
  room,
}) => {
  const duck = await join('duck')
  await expect(duck.getByText('duck (host) (you)')).toBeVisible()
  const pig = await join('pig')
  await pig.goto('/')
  await pig.getByLabel('Room', { exact: true }).fill(room)
  await pig.getByLabel('Your name').fill('not.valid')
  await pig.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(pig).toHaveURL('/')
  await expect(pig.getByText('Use 1 to 16 letters')).toBeVisible()
  await expect(pig.getByLabel('Your name')).toBeFocused()
  await pig.getByLabel('Your name').fill('piglet')
  await pig.getByLabel('Your name').press('Enter')
  await expect(pig).toHaveURL(`/${room}/piglet`)
  await expect(pig.getByText('Waiting for duck to start')).toBeVisible()
  await expect(duck.getByRole('list', { name: 'Players' })).toContainText('piglet')
  await pig.goBack()
  await expect(pig.getByRole('button', { name: 'Join', exact: true })).toBeVisible()
  await expect(duck.getByRole('list', { name: 'Players' })).not.toContainText('piglet')
})

test('a URL with only a room asks for the name', async ({ join, room }) => {
  const page = await join('duck')
  await page.goto(`/${room}`)
  await expect(page).toHaveURL(`/?room=${room}`)
  await expect(page.getByLabel('Room', { exact: true })).toHaveValue(room)
  await expect(page.getByLabel('Your name')).toBeFocused()
})

test('an invalid name is explained', async ({ join }) => {
  const page = await join('not.valid')
  await expect(page.getByRole('alert')).toContainText('1 to 16 letters')
  await expect(page.getByRole('button')).toHaveCount(0)
})

test('a public room is listed on the home page, and a private one is not', async ({
  join,
  room,
}) => {
  const visitor = await join('visitor')
  await visitor.goto('/')
  const listed = visitor.getByRole('button', { name: `Join ${room}`, exact: true })
  const duck = await join('duck')
  await expect(duck.getByText(/^Private room/)).toBeVisible()

  await duck.goto('/')
  await duck.getByLabel('Room', { exact: true }).fill(room)
  await duck.getByLabel('Your name').fill('duck')
  await expect(listed).toHaveCount(0)
  await duck.getByRole('radio', { name: /Public/ }).check()
  await duck.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(duck.getByText(/^Public room/)).toBeVisible()

  await listed.click()
  await expect(visitor.getByLabel('Your name')).toBeFocused()
  await visitor.getByLabel('Your name').fill('pig')
  await listed.click()
  await expect(visitor).toHaveURL(`/${room}/pig`)
  await expect(visitor.getByText('Waiting for duck to start')).toBeVisible()

  // The choice survives a reload, which closes and opens an empty room.
  await visitor.close()
  await duck.reload()
  await expect(duck.getByText(/^Public room/)).toBeVisible()
})

test('the link shown in a room brings a friend into it', async ({ join, room }) => {
  const duck = await join('duck')
  const link = await duck.getByLabel('Link to this room').inputValue()
  const pig = await join('pig')
  await pig.goto(link)
  await expect(pig.getByLabel('Room', { exact: true })).toHaveValue(room)
  await expect(pig.getByLabel('Your name')).toBeFocused()
  await pig.keyboard.type('piglet')
  await pig.keyboard.press('Enter')
  await expect(pig.getByText('Waiting for duck to start')).toBeVisible()
})

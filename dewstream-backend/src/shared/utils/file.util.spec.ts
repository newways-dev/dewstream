import { ReadStream } from 'fs'
import { Readable } from 'stream'

import { validateFileFormat, validateFileSize } from './file.util'

const streamOf = (bytes: number) =>
	Readable.from([Buffer.alloc(bytes)]) as unknown as ReadStream

describe('validateFileFormat', () => {
	const allowed = ['jpg', 'png', 'webp']

	it('accepts a file whose extension is allowed', () => {
		expect(validateFileFormat('avatar.png', allowed)).toBe(true)
	})

	it('uses the last extension of a name with several dots', () => {
		expect(validateFileFormat('my.holiday.photo.webp', allowed)).toBe(true)
		expect(validateFileFormat('photo.png.exe', allowed)).toBe(false)
	})

	it('rejects other formats and names without an extension', () => {
		expect(validateFileFormat('notes.txt', allowed)).toBe(false)
		expect(validateFileFormat('README', allowed)).toBe(false)
	})
})

describe('validateFileSize', () => {
	it('is true when the stream is within the limit', async () => {
		await expect(validateFileSize(streamOf(1000), 1000)).resolves.toBe(true)
	})

	it('is false when the stream is larger than the limit', async () => {
		await expect(validateFileSize(streamOf(1001), 1000)).resolves.toBe(false)
	})

	it('rejects when the stream fails', async () => {
		const broken = new Readable({
			read() {
				this.destroy(new Error('disk error'))
			}
		}) as unknown as ReadStream

		await expect(validateFileSize(broken, 1000)).rejects.toThrow('disk error')
	})
})

import { z } from 'zod'

export const createPlanSchema = z.object({
	title: z.string().min(1),
	description: z.string().optional(),
	// the <number> generic keeps the input type a number (zod 4 makes it `unknown`)
	price: z.coerce.number<number>().positive()
})

// z.coerce makes the form value (a string) differ from the parsed value (a number),
// so react-hook-form needs both types
export type TypeCreatePlanSchemaInput = z.input<typeof createPlanSchema>
export type TypeCreatePlanSchema = z.output<typeof createPlanSchema>

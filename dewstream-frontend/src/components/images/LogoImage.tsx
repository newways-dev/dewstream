export function LogoImage() {
	return (
		<svg
			xmlns='http://www.w3.org/2000/svg'
			viewBox='0 0 48 48'
			width={42}
			height={42}
		>
			<title>Logo</title>
			<rect
				x='1'
				y='1'
				width='46'
				height='46'
				rx='13'
				className='fill-primary'
			/>
			<path
				className='fill-white'
				d='M24 9C24 9 13 21 13 28a11 11 0 0 0 22 0C35 21 24 9 24 9Z'
			/>
			<path
				className='fill-primary stroke-primary'
				strokeWidth='1.5'
				strokeLinejoin='round'
				d='M21 23v10l9-5Z'
			/>
		</svg>
	)
}

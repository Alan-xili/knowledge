import { useId } from 'react'

export function Cloud({ small = false }: { small?: boolean }) {
  const shadow = useId()
  return (
    <svg viewBox={small ? '65 37 158 128' : '0 0 290 196'} className="cloud-art" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={shadow} x1="146" y1="55" x2="146" y2="155" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fffefb" /><stop offset="1" stopColor="#edeee8" />
        </linearGradient>
      </defs>
      {!small && <g>
        <ellipse cx="148" cy="170" rx="86" ry="10" fill="#b0d7c5" opacity=".55" />
        <path d="M44 65q5 0 7-9 2 9 7 9-5 1-7 9-2-8-7-9ZM218 44q6-1 8-11 2 10 8 11-6 2-8 11-2-9-8-11ZM235 125q5 0 7-8 2 8 7 8-5 2-7 8-2-6-7-8Z" fill="#eabb74" />
        <path d="M45 119h-9m4.5-4.5v9M246 78h-9m4.5-4.5v9" stroke="#85af9c" strokeWidth="2" strokeLinecap="round"/>
        <path d="M76 35q11-10 22-3M225 148q12 1 17-7" stroke="#a3c7b7" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 5"/>
        <circle cx="63" cy="146" r="3" fill="#b2c3e6"/><circle cx="201" cy="29" r="3" fill="#e5a99a"/>
      </g>}
      <path d="M90 133c-30-2-34-40-10-52 5-3 10-4 15-4 4-20 20-31 38-28 9-10 31-11 43 5 13-3 28 7 29 22 23 4 29 37 10 49-7 5-15 8-26 8Z" fill={'url(#' + shadow + ')'} stroke="#5c796c" strokeWidth="2.8" strokeLinejoin="round"/>
      <ellipse cx="113" cy="111" rx="9" ry="5" fill="#efb3b2"/><ellipse cx="178" cy="111" rx="9" ry="5" fill="#efb3b2"/>
      <path d="M122 101v3m44-3v3m-25 1q5 6 10 0" stroke="#33463f" strokeWidth="3.4" strokeLinecap="round"/>
      <path d="M103 119q23-9 43 6 20-15 43-6v38q-24-6-43 7-19-13-43-7Z" fill="#a995da" stroke="#69538e" strokeWidth="2.8" strokeLinejoin="round"/>
      <path d="M107 118q22-8 39 6 18-14 39-6v31q-21-5-39 10-18-15-39-10Z" fill="#faf5e8" stroke="#69538e" strokeWidth="2.2" strokeLinejoin="round"/>
      <path d="M146 125v33m-31-32q12 0 23 6m-23 1q12 0 23 6m16-7q11-6 23-6m-23 13q11-6 23-6" stroke="#a397bc" strokeWidth="1.6" strokeLinecap="round"/>
      <path d="M99 130c12-5 18 7 9 13-6 4-12 1-14-3m98-10c-12-5-18 7-9 13 6 4 12 1 14-3" fill="#fbfaf4" stroke="#5c796c" strokeWidth="2.5" strokeLinecap="round"/>
    </svg>
  )
}

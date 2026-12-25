<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Admin sign in · Suno Live</title>
<link rel="stylesheet" href="/panel/admin.css?v={{ filemtime(public_path('panel/admin.css')) }}"><script defer src="/panel/admin.js?v={{ filemtime(public_path('panel/admin.js')) }}"></script></head>
<body class="login">
<div class="art">
@include('brand')
<div class="stage">
<svg viewBox="0 0 600 420" aria-hidden="true">
<defs>
<linearGradient id="metal"><stop stop-color="#a495ff"/><stop offset=".22" stop-color="#f6f5ff"/><stop offset=".54" stop-color="#e4e2ff"/><stop offset=".83" stop-color="#a7a1ff"/><stop offset="1" stop-color="#7263dd"/></linearGradient>
<linearGradient id="rim" x2=".7" y2="1"><stop stop-color="white"/><stop offset=".58" stop-color="#c9c0ff"/><stop offset="1" stop-color="#8873f9"/></linearGradient>
<linearGradient id="wave"><stop stop-color="#cabaff" stop-opacity="0"/><stop offset=".3" stop-color="#ffbcf5"/><stop offset=".7" stop-color="#b5efff"/><stop offset="1" stop-color="#cabaff" stop-opacity="0"/></linearGradient>
<pattern id="mesh" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.6" fill="#48379e"/></pattern>
</defs>
@foreach([126,165,206,250] as $radius)<circle cx="300" cy="210" r="{{ $radius }}" stroke="#fff" fill="none" opacity=".18"/>@endforeach
<path stroke="url(#wave)" stroke-linecap="round" stroke-width="5" d="@for($i=0;$i<65;$i++) @php($h=round((10+abs(sin($i*.42))*65)*(.35+abs(sin($i*1.88))*.65)))M{{ 12+$i*9 }} {{ 212-$h }}v{{ 2*$h }} @endfor"/>
<g transform="rotate(16 300 206)" class="mic">
<path d="M300 288v58m-51 0h102M213 188v22a87 87 0 0 0 174 0v-22" fill="none" stroke="#5742b1" stroke-width="22" stroke-linecap="round"/>
<path d="M300 285v57m-51 0h102M213 184v22a87 87 0 0 0 174 0v-22" fill="none" stroke="url(#rim)" stroke-width="18" stroke-linecap="round"/>
<rect x="238" y="58" width="124" height="213" rx="62" fill="url(#metal)" stroke="url(#rim)" stroke-width="4"/>
<rect x="244" y="65" width="112" height="161" rx="56" fill="url(#mesh)"/>
<rect x="238" y="155" width="124" height="12" fill="url(#rim)"/>
<circle cx="300" cy="245" r="7" fill="#6742ff" stroke="white" stroke-width="2"/></g>
@foreach([[148,86],[475,147],[416,346],[95,300]] as [$x,$y])<path transform="translate({{ $x }} {{ $y }})" fill="#fff" d="M0-13Q1 0 12 0Q0 1 0 13Q-1 1-12 0Q-1 0 0-13"/>@endforeach
</svg>
<h1>Community in sync.</h1><p>Manage your members, live rooms and creators.</p></div>
<span class="caption">SUNO LIVE &nbsp; / &nbsp; ADMIN CONSOLE</span>
</div>
<main>
<form action="/login" method="post">@csrf
@include('brand')
<span class="tile purple">@include('icon',['icon'=>'shield-check'])</span>
<h1>Admin sign in</h1><p>Welcome back. Sign in to manage Suno Live.</p>
@if(session("denied"))<div class="error" role="alert">Check your email, password and admin access.</div>@endif
@if($errors->any())<div class="error" role="alert">{{ $errors->first() }}</div>@endif
<label>Email address<div class="input">@include('icon',['icon'=>'mail'])<input name="email" type="email" required value="{{ old('email') }}" placeholder="name@example.com" autocomplete="username"></div></label>
<label for="password">Password</label><div class="input">@include('icon',['icon'=>'lock-keyhole'])<input id="password" type="password" name="password" required placeholder="Enter your password" autocomplete="current-password"><button type="button" class="plain square" aria-label="Show password" id="reveal">@include('icon',['icon'=>'eye'])</button></div>
<button class="submit">Sign in @include('icon',['icon'=>'arrow-right'])</button>
<small>@include('icon',['icon'=>'lock-keyhole']) Restricted to authorized administrators</small>
</form></main></body></html>

<form method="post" action="/reset-password">@csrf
<h1>Reset your Suno Live password</h1>
<input type="hidden" name="token" value="{{ $token }}">
<input type="email" name="email" required value="{{ request('email') }}">
<input type="password" name="password" required minlength="10" placeholder="New password">
<input type="password" name="password_confirmation" required placeholder="Confirm password">
<button>Save password</button></form>

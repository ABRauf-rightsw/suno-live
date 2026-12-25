@extends('panel',['title'=>['credits'=>'Coin management','rates'=>'Country rates','content'=>'Events & policies','audit'=>'Audit log','operators'=>'Permissions'][$section]??ucfirst($section)])
@section('content')
@switch($section)
@case('payments')
<section class="table"><div class="bar"><h2>Payment review</h2></div><div class="scroll"><table><thead><tr><th>Request</th><th>Status</th><th>Actions</th></tr></thead><tbody>
@forelse($payments as $row)<tr><td><div>#{{ $row->id }} · Member {{ $row->user_id }} · {{ $row->kind }} via {{ $row->method }} · <b>{{ $row->paisa-$row->fee }} paisa net</b> · {{ $row->fee }} fee
@if($row->proof)<a href="/ops/proof/{{ $row->id }}">Payment proof</a>@else {{ decrypt($row->destination,false) }} @endif</div></td><td><span class="pill">{{ $row->status }}</span></td><td>@if($row->kind==='withdraw'&&$row->status!=='processing')
<form action="/ops/progress" method="post">@csrf <input type="hidden" name="id" value="{{ $row->id }}"><button name="status" value="{{ ['pending'=>'review','review'=>'approved','approved'=>'processing'][$row->status] }}">{{ ['pending'=>'Begin review','review'=>'Approve withdrawal','approved'=>'Claim for payment'][$row->status] }}</button></form>
@endif
@if($row->status==='processing')<small>Only operator #{{ $row->processor_id }} may send and confirm this payment.</small>@endif
<form action="/ops/decide" method="post">@csrf <input type="hidden" name="nonce" value="{{ Str::uuid() }}"><input type="hidden" name="id" value="{{ $row->id }}">@if($row->kind==='recharge'||($row->status==='processing'&&$row->processor_id===auth()->id()))<input name="reference" placeholder="Unique payment reference"><button name="decision" value="approve">Confirm payment made</button>@endif @if($row->status!=='processing')<button name="decision" value="reject">Reject</button>@endif</form></td></tr>
@empty<tr><td class="empty" colspan="3">No records to display</td></tr>@endforelse
</tbody></table></div>@include("pager",["rows"=>$payments])</section>

<section><h2>Payment controls</h2>
<form method="post" action="/ops/method">@csrf <input name="name" required placeholder="Payment method"><button name="enabled" value="1">Enable</button> <button class="light" name="enabled" value="0">Disable</button></form></section>
@break
@case('credits')

<section><h2>Credit coins</h2><form method="post" action="/ops/assign">@csrf <input type="hidden" name="nonce" value="{{ Str::uuid() }}"><input name="suno_id" required placeholder="Suno ID"> <input name="coins" required type="number" min="1" placeholder="Coins"> <input name="reason" required placeholder="Reason"> <button class="light">Credit account</button></form></section>
<section><h3>Reverse a credit, conversion or gift</h3><form method="post" action="/ops/reverse" onsubmit="return confirm('Post the inverse of this operation?')">@csrf <input type="hidden" name="nonce" value="{{ Str::uuid() }}"><input name="id" required placeholder="Operation ID"><input name="reason" required placeholder="Reason"><button>Post reversal</button></form></section>
@break
@case('rates')
<section class="table"><div class="bar"><h2>Current rules</h2></div><div class="scroll"><table><thead><tr><th>Country</th><th>Host bps</th><th>Agency bps</th><th>Paisa per 1,000</th><th>Minimum</th><th>Fee</th></tr></thead><tbody>
@forelse($rates as $row)<tr><td>{{ $row->country }}</td><td>{{ $row->host_bps }}</td><td>{{ $row->agency_bps }}</td><td>{{ $row->paisa_per_thousand }}</td><td>{{ $row->minimum }}</td><td>{{ $row->fee }}</td></tr>
@empty<tr><td class="empty" colspan="6">No records to display</td></tr>@endforelse
</tbody></table></div>@include("pager",["rows"=>$rates])</section>

<section><h2>Country rules</h2><p>10,000 basis points equal 100%. Remaining points accrue to the platform. Enter cash values in PKR paisa.</p><form method="post" action="/ops/rates">@csrf
@foreach(['country','host_bps','agency_bps','paisa_per_thousand','minimum','fee'] as $key)<label>{{ str_replace('_',' ',$key) }} <input name="{{ $key }}" required size="8"></label> @endforeach<button>Save rate</button></form></section>
@break
@case('store')
<section class="table"><div class="bar"><h2>Gift catalog</h2></div><p>Each gift plays full screen for everyone in the room. Upload a Lottie JSON (transparent, recommended) or an MP4/WebM video up to 15 MB; videos on a black background blend into the room. Without an upload the app plays its built-in effect. New gifts stay disabled until you enable them at a price.</p><div class="scroll"><table><thead><tr><th>Gift</th><th>Price, effect and order</th><th>Artwork and animation</th></tr></thead><tbody>
@forelse($gifts as $row)<tr><td>@if($row->icon)<img src="{{ asset('storage/'.$row->icon) }}" alt="" width="40" height="40" style="vertical-align:middle;object-fit:contain"> @endif<strong>{{ $row->name }}</strong><br><small>{{ $row->category }} · {{ $row->enabled ? 'Enabled' : 'Disabled' }}</small></td>
<td><form method="post" action="/ops/gift">@csrf <input type="hidden" name="id" value="{{ $row->id }}"><input name="coins" type="number" min="1" placeholder="Coins" required value="{{ $row->coins }}" size="7"> <select name="effect" aria-label="Effect"><option value="">Automatic effect</option>@foreach(['burst'=>'Burst','fly'=>'Fly across','drive'=>'Drive across','pounce'=>'Pounce','rain'=>'Rain'] as $value=>$label)<option value="{{ $value }}" @selected($row->effect===$value)>{{ $label }}</option>@endforeach</select> <input name="position" type="number" min="0" max="1000" value="{{ $row->position }}" size="4" aria-label="Order" title="Order"> <button name="enabled" value="1">Enable at price</button> <button class="light" name="enabled" value="0">Disable</button></form></td>
<td><form method="post" action="/ops/gift-media" enctype="multipart/form-data">@csrf <input type="hidden" name="id" value="{{ $row->id }}"><label>Icon <input type="file" name="icon" accept="image/png,image/webp,image/gif"></label> <label>Animation <input type="file" name="animation" accept=".json,video/mp4,video/webm"></label> <button>Upload</button>@if($row->icon) <button class="light" name="clear" value="icon">Remove icon</button>@endif @if($row->animation) <button class="light" name="clear" value="animation">Remove animation</button><br><small><a href="{{ asset('storage/'.$row->animation) }}" target="_blank" rel="noopener">{{ $row->animation_type === 'lottie' ? 'Lottie' : 'Video' }} uploaded</a></small>@endif</form></td></tr>
@empty<tr><td class="empty" colspan="3">No records to display</td></tr>@endforelse
</tbody></table></div>@include("pager",["rows"=>$gifts])</section>

<section><h3>Add gift</h3><form method="post" action="/ops/gift-new">@csrf <input name="name" required maxlength="40" placeholder="Name, e.g. Lion"> <input name="category" required maxlength="40" placeholder="Category, e.g. Animals"> <input name="coins" type="number" min="1" required placeholder="Coins"> <select name="effect" aria-label="Effect"><option value="">Automatic effect</option><option value="burst">Burst</option><option value="fly">Fly across</option><option value="drive">Drive across</option><option value="pounce">Pounce</option><option value="rain">Rain</option></select> <button>Add gift</button></form></section>

<section><h3>Add recharge package</h3><form method="post" action="/ops/package">@csrf @foreach(['name','coins','bonus','paisa'] as $key)<input required placeholder="{{ $key }}" name="{{ $key }}"> @endforeach<button>Add package</button></form>
<h3>30 day memberships</h3><form method="post" action="/ops/tier">@csrf <select name="tier"><option>VIP</option><option>SVIP</option></select> <input name="coins" required placeholder="Coins"><button>Set price</button></form></section>
@break
@case('ledger')
<section class="table"><div class="bar"><h2>Ledger entries</h2></div><div class="scroll"><table><thead><tr><th>Operation</th><th>Member</th><th>Asset</th><th>Change</th><th>Balance</th><th>Time (UTC)</th></tr></thead><tbody>
@forelse($activity as $row)<tr><td>{{ $row->operation_id }}</td><td>{{ $row->user_id }}</td><td>{{ $row->asset }}</td><td>{{ $row->delta }}</td><td>{{ $row->balance }}</td><td>{{ $row->created_at }}</td></tr>
@empty<tr><td class="empty" colspan="6">No records to display</td></tr>@endforelse
</tbody></table></div>@include("pager",["rows"=>$activity])</section>

<section><h2>Ledger export</h2><form action="/ops/export"><input type="date" name="from" required><input type="date" name="to" required><input placeholder="Country code (optional)" name="country"><button>Download CSV</button></form></section>
@break
@case('content')

<section><h2>Country event</h2><form method="post" action="/ops/event">@csrf <input placeholder="Name" name="name" required><input name="country" required placeholder="Country code"><input name="description" required placeholder="Description"><label>Start UTC<input type="datetime-local" required name="starts_at"></label><label>End UTC<input type="datetime-local" required name="ends_at"></label><button>Publish event</button></form></section>
<section><h2>Policies</h2>@foreach($pages as $page)<details><summary>{{ $page->slug }}</summary><form method="post" action="/ops/page">@csrf <input type="hidden" name="slug" value="{{ $page->slug }}"><textarea name="body" rows="10" required>{{ $page->body }}</textarea><button>Publish</button> @if($page->body)<a href="/policy/{{ $page->slug }}">Read policy</a>@endif</form></details>@endforeach @include('pager',['rows'=>$pages])</section>
@break
@case('discovery')

<section><h2>Room categories</h2>@foreach($categories as $c)<span class="pill">{{ $c->name }} · {{ $c->enabled?'On':'Off' }}</span> @endforeach<form method="post" action="/ops/category">@csrf <input name="name" required placeholder="Category"><button name="enabled" value="1">Enable</button><button name="enabled" value="0">Disable</button></form>@include('pager',['rows'=>$categories])</section>
<section><h2>Room controls</h2><form method="post" action="/ops/room">@csrf <input name="id" required placeholder="Room ID"><select name="feature"><option>featured</option><option>official</option><option>close</option></select><select name="value"><option value="1">Apply</option><option value="0">Remove badge</option></select><button>Update room</button></form><h3>Levels</h3><form method="post" action="/ops/level">@csrf <select name="metric"><option>wealth</option><option>charm</option></select><input name="threshold" required placeholder="Coin threshold"><input name="name" required placeholder="Level name"><button>Save level</button></form></section>
<section><h2>Achievement rules</h2><form method="post" action="/ops/achievement">@csrf <select name="metric"><option>wealth</option><option>charm</option></select><input name="name" required placeholder="Name"><input name="threshold" required placeholder="Coin threshold"><input required name="icon" placeholder="Emoji"><button>Save badge</button></form></section>
@break
@case('operators')

<section><h2>Operator permissions</h2><form method="post" action="/ops/grant">@csrf <input name="suno_id" required placeholder="Suno ID"><select name="role"><option>admin</option><option>country_manager</option></select><button name="mode" value="add">Grant role</button> <button class="light" name="mode" value="remove">Revoke role</button></form><small>Only admins and super admins have portal access.</small></section>
@break
@case('audit')
<section class="table"><div class="bar"><h2>Operator activity</h2></div><div class="scroll"><table><thead><tr><th>Time (UTC)</th><th>Operator</th><th>Action</th><th>Subject</th></tr></thead><tbody>
@forelse($logs as $row)<tr><td>{{ $row->created_at }}</td><td>{{ $row->user_id }}</td><td>{{ $row->action }}</td><td>{{ $row->subject }}</td></tr>
@empty<tr><td class="empty" colspan="4">No records to display</td></tr>@endforelse
</tbody></table></div>@include("pager",["rows"=>$logs])</section>

@break
@case('transfers')
<section class="table"><div class="bar"><h2>Transfer requests</h2></div><div class="scroll"><table><thead><tr><th>Host</th><th>From agency</th><th>To agency</th><th>Decision</th></tr></thead><tbody>
@forelse($transfers as $row)<tr><td>{{ $row->user_id }}</td><td>{{ $row->source_id }}</td><td>{{ $row->destination_id }}</td><td><form method="post" action="/ops/transfer">@csrf <input name="id" type="hidden" value="{{ $row->id }}"><button name="status" value="approved">Approve transfer</button> <button class="light" name="status" value="rejected">Reject</button></form></td></tr>
@empty<tr><td class="empty" colspan="4">No records to display</td></tr>@endforelse
</tbody></table></div>@include("pager",["rows"=>$transfers])</section>

@break
@case('agencies')
<section class="table"><div class="bar"><h2>Directory</h2></div><div class="scroll"><table><thead><tr><th>ID</th><th>Name</th><th>Status</th><th>Review</th></tr></thead><tbody>
@forelse($agencies as $row)<tr><td>#{{ $row->id }}</td><td>{{ $row->name }}<small>{{ $row->suno_id??$row->country??"" }}</small></td><td><span class="pill {{ $row->status }}">{{ ucfirst($row->status) }}</span></td><td>@if($row->status==="pending")<details><summary>Review application</summary>{{ decrypt($row->verification,false) }}<form method="post" action="/ops/agencies">@csrf <input type="hidden" name="id" value="{{ $row->id }}"><button name="status" value="approved">Approve</button> <button class="light" name="status" value="rejected">Reject</button></form></details>@else — @endif</td></tr>
@empty<tr><td class="empty" colspan="4">No records to display</td></tr>@endforelse
</tbody></table></div>@include("pager",["rows"=>$agencies])</section>

@break
@case('hosts')
<section class="table"><div class="bar"><h2>Directory</h2></div><div class="scroll"><table><thead><tr><th>ID</th><th>Name</th><th>Status</th><th>Review</th></tr></thead><tbody>
@forelse($hosts as $row)<tr><td>#{{ $row->id }}</td><td>{{ $row->name }}<small>{{ $row->suno_id??$row->country??"" }}</small></td><td><span class="pill {{ $row->status }}">{{ ucfirst($row->status) }}</span></td><td>@if($row->status==="review")<details><summary>Review application</summary>{{ decrypt($row->verification,false) }}<form method="post" action="/ops/hosts">@csrf <input type="hidden" name="id" value="{{ $row->id }}"><button name="status" value="approved">Approve</button> <button class="light" name="status" value="rejected">Reject</button></form></details>@else — @endif</td></tr>
@empty<tr><td class="empty" colspan="4">No records to display</td></tr>@endforelse
</tbody></table></div>@include("pager",["rows"=>$hosts])</section>

@break
@endswitch
@endsection

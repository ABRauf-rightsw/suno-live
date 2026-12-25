@extends('panel',['title'=>['dashboard'=>'Dashboard','members'=>'Members','rooms'=>'Live rooms','settings'=>'Platform settings','moderation'=>'Moderation'][$section],'subtitle'=>$section==='dashboard'?'Welcome back, '.Str::before(auth()->user()->name,' ').'. Here’s your community at a glance.':null])
@section('content')
@if($section==='dashboard')
<div class="stats">
@foreach($stats as [$name,$count,$icon,$color,$link])
<div class="stat {{ $color }}">
<span class="tile">@include('icon')</span>
<div><span>{{ $name }}</span><strong>{{ number_format($count) }}</strong></div>
@if($link)<a href="{{ $link }}" aria-label="View {{ $name }}">@include('icon',['icon'=>'arrow-up-right'])</a>@endif
</div>
@endforeach
</div>
<div class="insights">
<section class="chart">
<div class="bar"><h2>New members</h2><form><input type="hidden" name="section" value="dashboard">
<select aria-label="Chart period" name="days" onchange="this.form.submit()">@foreach([7,14,30] as $n)<option value="{{ $n }}" @selected($n===$days)>Last {{ $n }} days</option>@endforeach</select></form></div>
<p><i></i> {{ array_sum($series) }} registrations</p>
@php
$max=max(3,ceil(max($series)/3)*3);
$points=[];
foreach(array_values($series) as $i=>$n) $points[]=($i*600/($days-1)).','. (144-144*$n/$max);
@endphp
<div class="plot" aria-label="Daily registrations">
<svg viewBox="0 0 600 144" preserveAspectRatio="none" aria-hidden="true">
<defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7752ff" stop-opacity=".4"/><stop offset="1" stop-color="#7752ff" stop-opacity=".03"/></linearGradient></defs>
<polygon fill="url(#area)" points="0,144 {{ implode(' ',$points) }} 600,144"/>
<polyline stroke="#7651ed" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round" fill="none" points="{{ implode(' ',$points) }}"/>
</svg>
@for($i=0;$i<=3;$i++)<div class="gridline" style="bottom:{{ $i*100/3 }}%"><span>{{ $max*$i/3 }}</span></div>@endfor
@foreach($series as $day=>$value)
@php $left=$loop->index*100/($days-1); @endphp
@if($loop->index%ceil($days/7)===0 && $loop->remaining>=ceil($days/10) || $loop->last)<span class="xlabel" style="left:{{ $left }}%">{{ $day }}</span>@endif
<span class="point" tabindex="0" aria-label="{{ $day }} · {{ $value }}" style="left:{{ $left }}%;bottom:{{ 100*$value/$max }}%"></span>
@endforeach</div></section>
<section class="voice">
<div class="bar"><h2>@include('icon',['icon'=>'audio-lines']) Voice activity</h2>@if(auth()->user()->permits('*'))<a href="/ops/reports" aria-label="View reports">@include('icon',['icon'=>'arrow-up-right'])</a>@endif</div>
<div class="wave">@for($i=0;$i<66;$i++)<b style="height:{{ 8+abs(sin($i*.155))*abs(cos($i*.92))*90 }}%"></b>@endfor</div>
<strong>{{ number_format($minutes) }} <span>min @if(config("agora.limit")) / {{ number_format(config("agora.limit")) }} @endif</span></strong><p>Reserved this month · {{ $grants }} active grants</p>
<div class="voiceFoot"><div><b>{{ $hosts }}</b> Approved hosts</div><div><b>{{ $agencies }}</b> Agencies</div></div>
</section>
</div>
@endif
@if(isset($users))
<section class="table">
<div class="bar"><h2>{{ $section==='dashboard'?'Recent members':'Member directory' }} <sup>{{ $users->total() }}</sup></h2>
@if($section==='dashboard')<a href="/admin?section=members">View all @include('icon',['icon'=>'arrow-right'])</a>
@else
<form><input type="hidden" name="size" value="{{ $users->perPage() }}"><input type="hidden" name="section" value="members"><input name="q" type="search" value="{{ request('q') }}" aria-label="Search" placeholder="Name, email or Suno ID" maxlength="100">
<select aria-label="Status" name="status"><option value="">All statuses</option>@foreach(['active','banned','suspended','deletion_requested'] as $v)<option value="{{ $v }}" @selected(request('status')===$v)>{{ Str::headline($v) }}</option>@endforeach</select>
<button>@include('icon',['icon'=>'list-filter']) Filter</button><a href="/admin?section=members">Reset</a></form>@endif</div>
<div class="scroll"><table><thead><tr><th>Member</th><th>Suno ID</th><th>Role</th><th>Country</th><th>Joined</th><th>Status</th><th>Action</th></tr></thead>
<tbody>
@forelse($users as $member)
@php
$all=$roles->get($member->id,collect())->pluck('role')->all();
$role=current(array_intersect(['super_admin','admin','country_manager','host','agency_owner','agency_manager','moderator','user'],$all))?:'user';
@endphp
<tr><td><div class="person"><span class="avatar a{{ $member->id%4 }}">{{ Str::upper(Str::substr($member->name,0,1)) }}</span><div>{{ $member->name }}<small>{{ $member->email }}</small></div></div></td><td>{{ $member->suno_id }}</td><td>{{ Str::headline($role) }}</td><td>{{ $member->country }}</td><td>{{ $member->created_at?->format('d M Y') }}</td><td><span class="pill {{ $member->status }}">{{ Str::headline($member->status) }}</span></td>
<td>@if(in_array($role,['super_admin','admin','country_manager'])||auth()->id()===$member->id)
<span class="muted">{{ auth()->id()===$member->id?'You':'Protected' }}</span>
@else
<button class="light" data-open="edit{{ $member->id }}">Manage</button>
<dialog id="edit{{ $member->id }}"><div class="bar"><h2>Manage {{ $member->name }}</h2><button class="plain square" data-close aria-label="Close">@include('icon',['icon'=>'x'])</button></div>
<p>Suno ID {{ $member->suno_id }} · Current status {{ Str::headline($member->status) }}</p>
<form method="post" action="/admin/status/{{ $member->id }}">@csrf
<select name="status" required aria-label="Account status"><option value="">Choose new status</option>@foreach(['active','suspended','banned'] as $state)<option value="{{ $state }}" @disabled($state===$member->status)>{{ ucfirst($state) }}</option>@endforeach</select>
<button>Save status</button></form></dialog>@endif</td></tr>
@empty<tr><td colspan="7" class="empty">No matching members</td></tr>@endforelse
</tbody></table></div>@include('pager',['rows'=>$users])</section>
@elseif(isset($rooms))
@php($canManageRooms = auth()->user()->permits('*'))
<section class="table">
<div class="bar">
<h2>Live rooms <sup>{{ $rooms->total() }}</sup></h2>
<form action="/admin">
<input type="hidden" name="section" value="rooms">
<input type="hidden" name="size" value="{{ $rooms->perPage() }}">
<input type="search" name="q" value="{{ request('q') }}" placeholder="Room, ID or host" aria-label="Search rooms" maxlength="100">
<button>@include('icon',['icon'=>'search']) Search</button>
<a href="/admin?section=rooms">Reset</a>
</form>
</div>
<div class="scroll"><table>
<thead><tr><th>Room</th><th>Host</th><th>Topic</th><th>People</th><th>Seats used</th><th>Access</th><th>Badges</th>
@if($canManageRooms)<th>Manage</th>@endif</tr></thead>
<tbody>
@forelse($rooms as $room)
<tr>
<td><strong>{{ $room->name }}</strong><br>#{{ $room->id }} · {{ $room->country }}</td>
<td>{{ $room->owner?->name }}<br>{{ $room->owner?->suno_id }}</td>
<td>{{ $room->category }}</td><td>{{ $room->members_count }}</td>
<td>{{ $room->speakers_count }} / {{ $room->seats }}</td>
<td>{{ $room->private?'Protected':'Public' }}</td>
<td>{{ implode(' · ',array_filter([$room->featured?'Featured':null,$room->official?'Official':null])) ?: '—' }}</td>
@if($canManageRooms)
<td>
@foreach(['featured','official','close'] as $feature)
<form method="post" action="/ops/room" @if($feature==='close') onsubmit="return confirm('End room #{{ $room->id }} for everyone?')" @endif>
@csrf
<input type="hidden" name="id" value="{{ $room->id }}">
<input type="hidden" name="feature" value="{{ $feature }}">
<button class="light" name="value" value="{{ $feature==='close'||!$room->$feature?1:0 }}">{{ $feature==='close'?'End room':(($room->$feature?'Remove ':'Mark ').$feature) }}</button>
</form>
@endforeach
</td>
@endif
</tr>
@empty
<tr><td class="empty" colspan="8">No live rooms found</td></tr>
@endforelse
</tbody></table></div>
@include('pager',['rows'=>$rooms])
</section>
@elseif(isset($reports))
<section class="table"><div class="bar"><h2>Open reports</h2></div><div class="scroll"><table><thead><tr><th>Report</th><th>Member</th><th>Reason</th><th>Action</th></tr></thead><tbody>
@forelse($reports as $report)<tr><td>#{{ $report->id }}</td><td>{{ $report->name }} · {{ $report->suno_id }}</td><td>{{ $report->reason }}</td><td><form method="post" action="/admin/resolve/{{ $report->id }}">@csrf<button>Resolve</button></form></td></tr>
@empty<tr><td class="empty" colspan="4">No reports awaiting review</td></tr>@endforelse</tbody></table></div>@include('pager',['rows'=>$reports])</section>
@else
<section><h2>Feature access</h2>
@foreach($settings as $key=>$value)<article><strong>{{ ucfirst($key) }}</strong><form method="post" action="/admin/setting/0" onsubmit="return confirm('Change access to {{ $key }}?')">@csrf<button class="{{ $value?'':'light' }}" name="value" value="{{ (int)!$value }}">{{ $value?'Enabled':'Disabled' }}</button></form></article>@endforeach</section>
@endif
@endsection

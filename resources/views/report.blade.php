@extends('panel',['section'=>'report','title'=>'Platform reports','subtitle'=>'Community, balances and voice reservations'])
@section('content')
<section><form>
<select name="country" aria-label="Country"><option value="">All countries</option>
@foreach($countries as $c)<option value="{{ $c->code }}" @selected($country===$c->code)>{{ $c->flag }} {{ $c->name }}</option>@endforeach
</select>
<select name="period" aria-label="Reporting period">@foreach(['today'=>'Today','week'=>'This week','month'=>'This month'] as $p=>$label)<option value="{{ $p }}" @selected($period===$p)>{{ $label }}</option>@endforeach</select>
<button>Apply filters</button><a href="/ops/reports">Reset</a></form></section>
<div class="reportGrid">
@foreach(['Community and balances'=>$activity,'Period activity'=>$totals] as $name=>$metrics)
<section><h2>{{ $name }}</h2><p>{{ $loop->first?'Current snapshot':'Since '.$start->toDateString().' UTC' }}</p>
@foreach($metrics as $key=>$amount)<article><span>{{ $key }}</span><b>{{ number_format($amount) }}</b></article>@endforeach
@if($loop->last)<small>Gift totals use the recipient’s country and exclude reversals. Cash totals use account country and settlement date. Virtual units do not represent recognized PKR revenue.</small>@endif
</section>
@endforeach
</div>
<section class="table"><div class="bar"><h2>Daily audio reservations</h2></div>
<div class="scroll"><table><thead><tr><th>Date</th><th>Participant minutes</th><th>Accounts</th></tr></thead><tbody>
@forelse($byDay as $row)<tr><td>{{ $row->day }}</td><td>{{ number_format(intdiv((int)$row->seconds+59,60)) }}</td><td>{{ $row->users }}</td></tr>
@empty<tr><td colspan="3" class="empty">No audio grants in this period</td></tr>@endforelse
</tbody></table></div>
@include('pager',['rows'=>$byDay])
</section>
@endsection

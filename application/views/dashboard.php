
    <section class="probootstrap-xs-hero probootstrap-hero-colored">
      <div class="container">
        <div class="row">
          <div class="col-md-8 text-left probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
            <h1>Profile Page</h1>
            <p>Welcome, you are logged in as <?=$user->user_name?>   </p>
          </div>
        </div>
      </div>
    </section>

    <section class="probootstrap-section probootstrap-bg-white probootstrap-zindex-above-showcase">
      <div class="container"> 
        <!-- END row -->
        <div class="row col-md-8 off-set-md-2 probootstrap-gutter60">
          <table id="example" class=" table display" style="width:100%">
            <tr>
                <th>Name</th>
                <td><?=$user->user_name?></td>
            </tr>
            <tr>
                <th>Email</th>
                <td><?=$user->user_email?></td>
            </tr>
        
            <tr>
                <th>API KEY</th>
                <td><?=$user->user_key?></td>
            </tr>
            <tr>
                <th>Subscription Plan</t>
                <th><?php if($user->user_plan!="FREE"){ echo $user->user_plan.' <br/> Valid Till: '.date('D M jS, Y', strtotime($subscriptions->s_expires)); 
                    echo '<br><a class="btn btn-ghost" href="upgrade"><b> Change Plan</b></a>'; } else { echo $user->user_plan.' <br/> Valid Till: Forever  <br/> 
                    <a class="btn btn-ghost" href="upgrade"><b> UPGRADE PLAN</b></a> ';} ?>   
                </th>
            </tr>
            <tr>
                <th>Payment Details</th>
                <td><?php foreach($cardDetails as $card) {
                    echo $card->uc_vendor.' - '.$card->uc_cardno.'<br /> Expires: '.$card->uc_expiry.'<br />'; 
                } ?></td>
            </tr>
            <tr>
                <td>Available Competitions</td>
                <td><a href="coverage">View Coverage</a></td>
            </tr>

    </table>
          
        </div>
      </div>
    </section>

    <script type="text/javascript" src="https://code.jquery.com/jquery-3.3.1.js"> </script>
<?php

defined('BASEPATH') OR exit('No direct script access allowed');
use \GuzzleHttp\Client;
use \Psr\Http\Message\ServerRequestInterface as Request;
use \Psr\Http\Message\ResponseInterface as Response;

class Dashboard extends My_Controller {

	public function __construct() {
    parent::__construct();
    $this->load->model('Main_model');
        $this->is_restricted();
    // $client = new \GuzzleHttp\Client();
  }

 //  public function callit(){
 //  	$url = "";
 //  	$header = array('headers'=> '','X-auth-Token'=>'','X-Response-Control: full');
	// $response = $client->get($url,$header);
	// $json = json_decode($response->getBody(true));
 //  }

	public function profile() {
    $user = $this->db->get_where('users', array('user_email'=>$this->session->email))->row();
    $data['user'] = $user;
    $data['cardDetails'] = $this->db->get_where('user_cards', array('uc_userid'=>$user->user_id))->result();
		$data['subscriptions'] = $this->db->get_where('subscriptions', array('s_userid'=>$user->user_id))->row();

		$this->header($this->site_name." | Free and Easy to use football/soccer data API ");
		$this->load->view('dashboard', $data);
		$this->load->view('footer');
	}

	public function start_payment() {
		$this->load->helper('form');
		$amt = $this->input->post('amt', true);
		$trx = $this->input->post('trx', true);
		$userid = $this->input->post('userid', true);
		if($this->db->insert('subscriptions', array('s_userid'=>$userid, 's_ref'=>$trx, 's_amt'=>$amt))){
			echo "true";
		}
	}
	
	public function payment() {
		$user= $this->db->get_where('users', array('user_email'=>$this->session->email))->row();
		$data['user'] = $user;		
		$data['trx_ref'] = "FDA-".$user->user_id."-".time();
		$this->header($this->site_name." | Contact Us ");
		$this->load->view('upgrade', $data);
		$this->load->view('footer');
		
	}


	public function verify() {
		//$this->header('Forgot Password');
		$data['site_name'] = $this->site_name;
		$this->form_validation->set_rules('code', 'Verification code', 'required|min_length[8]');
		//$this->form_validation->set_rules('password', 'Password', 'trim|required');
		if ($this->form_validation->run()) {
			if ($this->Main_model->verify_code()) {
		$this->session->set_flashdata("msg","Account Verified  successfully."); 
		redirect(site_url('dashboard'));
			}else {
				$this->session->set_flashdata("error","Could not verify your Account; Did you enter the correct Code?"); 
			}
		}
			   	$this->header($this->site_name.' | Verify your accout');

			$this->load->view('verify', $data);
		
	   	$this->load->view('footer');

		}
		



	public function integrity_hash(){
    $this->form_validation->set_rules('amount', 'Amount', 'required');
    if ($this->form_validation->run()) {
      $this->load->helper('string');
      $amount = $this->input->post('amount', true);
      $userDetails = $this->dashboard_model->get_user_details($this->_user);
      $name= $userDetails['name'];
      $code = random_string('alnum', 8).''.time();
      $coinType = "NGN";
      $pb_key = "FLWPUBK-aeb346011e303624e945bedcc226bdf5-X"; //"FLWPUBK-7adb6177bd71dd43c2efa3f1229e3b7f-X"; 
      $amount_in_naira = $amount; 
      $customer_email = "$this->_user"; 
      $customer_firstname = "$name"; 
      $customer_lastname = "$name"; 
      $txref = "$code";
      $trnxid = '';
      $pmethod = "card"; 
      $seckey = ""; 
      $country = "NG"; 
      $currency = "NGN"; 
      $custom_description = "Hey ".$name.""; 
      $custom_logo = "https://playwisdom.com/assets/images/img/playw_small2_black.png"; 
      $custom_title = "playWisdom"; 
      $customer_phone = '';//$userDetails['number']; 
      $options = array( 
          "PBFPubKey" => $pb_key, 
          "amount" => $amount_in_naira, 
          "customer_email" => $customer_email, 
          "txref" => $txref, 
          "payment_method" => $pmethod, 
          "country" => $country, 
          "currency" => $currency, 
          "custom_description" => $custom_description, 
          "custom_logo" => $custom_logo, 
          "custom_title" => $custom_title,
          "customer_phone" => '',
          "customer_firstname" => $customer_firstname,
          "customer_lastname" => $customer_lastname,
      );
      // The keys in above are sorted by their ASCII value
       ksort($options);
      // The payload is rearranged and the values concatenated in the order of the sorted keys.
      $hashedPayload = '';
      foreach($options as $key => $value){
          $hashedPayload .= $value;
      }
      // This creates a the full string to be hashed:
      $completeHash = $hashedPayload.$seckey;
      // Generate the sha256 hash of the concatenated strings
      $hash = hash('sha256', $completeHash);

      $flutterArray = array(
          'integrity_hash'=> $hash,
          'txref' => $txref,
          'phone' =>'',
          'email' =>$customer_email,
          'amount' =>$amount,
          "payment_method" => $pmethod, 
          "country" => $country, 
          "currency" => $currency, 
          "custom_description" => $custom_description, 
          "custom_logo" => $custom_logo, 
          "custom_title" => $custom_title,
          "PBFPubKey" => $pb_key,
          "firstname" => $customer_firstname,
          "lastname" => $customer_lastname
      );
        $addressId=''; $newAddress ='';
          $this->dashboard_model->deposit_history($this->_user, $amount, $trnxid, $amount,$code,$coinType, $addressId, $newAddress);
          echo json_encode($flutterArray);
    }
   
  }
  

  public function function_test(){
	$this->load->library('curl');
		 if (isset($_GET['txref'])) {
        $ref = $_GET['txref'];
        echo $ref;
        $amount = ""; //Correct Amount from Server
        $currency = ""; //Correct Currency from Server
       	$query = array(
			            // "SECKEY" => "FLWSECK-e6db11d1f8a6208de8cb2f94e293450e-X",
			            "SECKEY" => "FLWSECK-350bcf828a859c0b7b25e250aa3de337-X",
			            "txref" => $ref
			        );

        $data_string = json_encode($query);
                
		// $ch = curl_init('https://ravesandboxapi.flutterwave.com/flwv3-pug/getpaidx/api/v2/verify');                                                                      
		$ch = curl_init('https://api.ravepay.co/flwv3-pug/getpaidx/api/v2/verify');                                                                      
        curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "POST");
        curl_setopt($ch, CURLOPT_POSTFIELDS, $data_string);                                              
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_HTTPHEADER, array('Content-Type: application/json'));

        $response = curl_exec($ch);

        $header_size = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
        $header = substr($response, 0, $header_size);
        $body = substr($response, $header_size);

        curl_close($ch);

        $resp = json_decode($response, true);

      	$paymentStatus = $resp['data']['status'];
        $chargeResponsecode = $resp['data']['chargecode'];
        $chargeAmount = $resp['data']['amount'];
        $chargeCurrency = $resp['data']['currency'];
        var_dump($resp);
        if (($chargeResponsecode == "00" || $chargeResponsecode == "0") && ($chargeAmount == $amount)  && ($chargeCurrency == $currency)) {
          //Give Value and return to Success page
        } else {
            //Dont Give Value and return to Failure page
        }
    }

  }
	public function payment_success(){
		$this->load->library('curl');
		$this->load->helper('form');
		$txref = $_GET['txref'];
		echo $txref;		
    	if ($txref) {
			$trnrecord = $this->db->get_where('subscriptions', array('s_ref'=>$txref))->row();
			if ($trnrecord){		
			        $ref = $trnrecord->s_ref;
			        $amount = $trnrecord->s_amt; //Correct Amount from Server
			        $currency = "NGN"; //Correct Currency from Server

			        $query = array(
			            // "SECKEY" => "FLWSECK-e6db11d1f8a6208de8cb2f94e293450e-X",
			            "SECKEY" => "FLWSECK-350bcf828a859c0b7b25e250aa3de337-X",
			            "txref" => $ref
			        );

			        $data_string = json_encode($query);
			                
					// $ch = curl_init('https://ravesandboxapi.flutterwave.com/flwv3-pug/getpaidx/api/v2/verify');                                                                      
					$ch = curl_init('https://api.ravepay.co/flwv3-pug/getpaidx/api/v2/verify');                                                                      
			        curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "POST");
			        curl_setopt($ch, CURLOPT_POSTFIELDS, $data_string);                                              
			        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
			        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
			        curl_setopt($ch, CURLOPT_HTTPHEADER, array('Content-Type: application/json'));

			        $response = curl_exec($ch);

			        $header_size = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
			        $header = substr($response, 0, $header_size);
			        $body = substr($response, $header_size);

			        curl_close($ch);

			        $resp = json_decode($response, true);

			      	$paymentStatus = $resp['data']['status'];
			      	$paymentRef = $resp['data']['flwref'];
			        $chargeResponsecode = $resp['data']['chargecode'];
              $chargeAmount = $resp['data']['amount'];
			        $paymentPlan = $resp['data']['paymentplan'];
			        $chargeCurrency = $resp['data']['currency'];
			        $startdate = $resp['data']['meta'][0]['updatedAt'];
			        $interval = $resp['data']['meta'][0]['metavalue'];
			      	// echo $paymentStatus = $resp['data']['meta'][0]['updatedAt'];

			        if (($chargeResponsecode == "00" || $chargeResponsecode == "0") && ($chargeAmount == $amount)  && ($chargeCurrency == $currency)) {
			            $s_userid = $trnrecord->s_userid;
			            // $s_amt = $resp['data']['status'];
			            // $s_expires  = strtotime($interval, $startdate);
			            // $s_plan = $amount;
			            // $s_date = $startdate;
			            // $s_status = $paymentStatus;
			            // $s_flwref = $paymentRef;
			            $startdate1 = strtotime($startdate);
			          $updateData = array(
			            's_expires'=> date("Y-m-d h:i:s", (strtotime("+".$interval, $startdate1))),
			            's_date'=> $startdate,
                  's_plan'=>$paymentPlan,
			            's_flwref'=>$paymentRef,
			            's_status'=> $paymentStatus
			   			 );

						$where = 's_id = "'.$trnrecord->s_id.'"';
						// $updatePay = $this->db->update_string('subscriptions', $updateData, $where);
            $updatePay = $this->db->update('subscriptions', $updateData, $where);
						if ($updatePay){

						$cardDetails = array(
			            'uc_cardno'=> $resp['data']['card']['cardBIN']." xxxx xxxx ".$resp['data']['card']['last4digits'],
			            'uc_expiry'=> $resp['data']['card']['expirymonth']."/".$resp['data']['card']['expiryyear'],
			            'uc_vendor'=> $resp['data']['card']['type'],
			            'uc_lifetoken'=> $resp['data']['card']['life_time_token'],
			            'uc_userid'=> $s_userid
			   			 );
						      $recordCard = $this->db->insert('user_cards', $cardDetails);
                  $metaname = "FREE";
                     if ($paymentPlan=='2932'){
                      $metaname = "Standard Monthly";
                    }
                    if ($paymentPlan=='2933'){
                      $metaname = "Standard Yearly";
                    }
                    if ($paymentPlan=='2934'){
                      $metaname = "Premium Monthly";
                    }
                    if ($paymentPlan=='2935'){
                      $metaname = "Premium Yearly";
                    }
                     if ($paymentPlan=='2937'){
                      $metaname = "Test Weekly";
                    }
            $where2 = 'user_id = "'.$trnrecord->s_userid.'"';
            $updatePlan = $this->db->update('users', array('user_plan'=>$metaname), $where2);
						}
						if($recordCard){
       //        var_dump($recordCard);
							// var_dump($updatePay);
              // echo date("Y-m-d h:i:s", (strtotime("+".$interval, $startdate1)));
		                redirect(site_url('dashboard?status=success'));
						}
			          //Give Value and return to Success page
			        } 

			        else {
		                redirect(site_url('dashboard?status=faked_details&cur='.$chargeCurrency.'stt='.$paymentStatus.'ref='.$resp));
			        }//
			    }//if trnrecord 
        	else{
			redirect(site_url('dashboard?status=no_trxref'));
        }
    }//if trnx

}


    public function flw_deposit_success(){
        $amount = $this->input->post('amount', true);
        $txref =  $this->input->post('txref', true);
        $flw_ref =  $this->input->post('flw_ref', true);
        $userID = $this->_user;
        $coinType = "NGN";
        $trnxid = $flw_ref;
        $uniqueID = $txref;
        $createdAt = date("Y-m-d H:i:s");
        //fetch the deposit amount from db and compare with the returned flw value b4 
        $depositHistory = $this->dashboard_model->get_deposit_history($uniqueID);
        $depAmount = $depositHistory['amount'];
        $depPaymentType = $depositHistory['payment_type'];
        if($amount >= $depAmount && $coinType==$depPaymentType){
            $userBalance = $this->db->get_where('account_balance', array('user_id' =>$this->user))->row()->fiat_balance;
            $firstDepositCheck = $this->db->get_where('deposit_history', array('user_id' =>$this->user,'status'=>'success'))->num_rows();
            //if($firstDepositCheck ==0){
                    if($amount >= 1000){ $bonus = $amount;}else{ $bonus = 0;}
                    $newBalance = $userBalance + $amount + $bonus;
                    $data2 = array(
                            'user_id'=>$userID,
                            'amount'=>$amount,
                            'date_created'=> $createdAt,
                            'trans_status'=>'Deposit',
                            'description'=>'Credit update for :'.$amount.' deposit with bonus of ₦'.$bonus
                    );
            /*}else{
                $newBalance = $userBalance + $amount;
                $data2 = array(
                            'user_id'=>$userID,
                            'amount'=>$amount,
                            'date_created'=> $createdAt,
                            'trans_status'=>'Deposit',
                            'description'=>'Credit update for :'.$amount.' deposit'
                );
            }*/
            //$newBalance = $userBalance + $amount;
            $balanceUpdate = $this->db->query("UPDATE account_balance SET fiat_balance=$newBalance WHERE user_id='$userID'");
            if($balanceUpdate){
                
                $this->db->insert('transaction_history',$data2);
                $this->db->query("UPDATE deposit_history SET status='success', trans_code='$trnxid' WHERE unique_id='$uniqueID'");
                $this->session->set_flashdata('msg', 'Payment Successfull'); exit();
                redirect(site_url('deposit'));
                echo 'success';
            }else{
                $this->session->set_flashdata('msg', 'Payment Successfull, account credited'); exit();
                redirect(site_url('deposit'));
                //echo 'failed';//The transaction will be updated in a return query
            }
        }else{
            echo 'failed';
        }
    }



    public function flw_deposit_failed(){
        
        $userID = $this->_user;
        $coinType = "NGN";
        $uniqueID = $this->input->post('txref', true);
        $this->db->query("UPDATE deposit_history SET status='failed' WHERE unique_id='$uniqueID'");
         $this->session->set_flashdata('error', 'Payment failed, Please try again'); exit();
        redirect(site_url('deposit'));
        echo 'success';
    }


}